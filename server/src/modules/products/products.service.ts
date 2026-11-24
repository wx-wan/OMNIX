import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import type { Prisma, Product } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { SubmitTaskProductsDto, TaskProductLineDto } from "./dto/product-master.dto";
import { ChatterService } from "../chatter/chatter.service";

/** 产品生命周期状态流转白名单（有限状态机）。 */
export const PRODUCT_TRANSITIONS: Record<string, string[]> = {
  requirement: ["designing", "obsolete"],
  designing: ["reviewing", "obsolete"],
  reviewing: ["released", "designing", "obsolete"],
  released: ["obsolete"],
  obsolete: ["released"],
};

export const PRODUCT_STATUS_LABELS: Record<string, string> = {
  requirement: "需求",
  designing: "设计中",
  reviewing: "评审中",
  released: "已发布",
  obsolete: "已停用",
};

export type ProductListFilters = {
  projectId?: string;
  sourceTaskId?: string;
  stageKey?: string;
  artifactKind?: string;
  q?: string;
};

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatter: ChatterService,
  ) {}

  async list(
    includeArchived = false,
    page?: number,
    pageSize?: number,
    filters: ProductListFilters = {},
  ) {
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(includeArchived ? {} : { archived: false }),
      ...(filters.projectId ? { projectId: filters.projectId } : {}),
      ...(filters.sourceTaskId ? { sourceTaskId: filters.sourceTaskId } : {}),
      ...(filters.stageKey ? { stageKey: filters.stageKey } : {}),
      ...(filters.artifactKind ? { artifactKind: filters.artifactKind } : {}),
      ...(filters.q
        ? {
            OR: [
              { name: { contains: filters.q, mode: "insensitive" } },
              { description: { contains: filters.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const decorate = (p: Product) => ({
      ...p,
      price: p.price != null ? p.price.toNumber() : null,
    });
    if (page != null && pageSize != null) {
      const take = Math.max(1, Math.min(Math.floor(pageSize) || 1, 200));
      const safePage = Math.max(1, Math.floor(page) || 1);
      const skip = (safePage - 1) * take;
      const items = await this.prisma.product.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
      });
      const total = await this.prisma.product.count({ where });
      return { data: items.map(decorate), total, page: safePage, pageSize: take };
    }
    const items = await this.prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
    return items.map(decorate);
  }

  async getOne(id: string) {
    const p = await this.prisma.product.findUnique({ where: { id } });
    if (!p) throw new NotFoundException(`Product ${id} not found`);
    const [bom, whereUsed, revisions] = await Promise.all([
      this.getBom(id),
      this.getWhereUsed(id),
      this.getRevisions(id),
    ]);
    return {
      ...p,
      price: p.price != null ? p.price.toNumber() : null,
      bom,
      whereUsed,
      revisions,
    };
  }

  create(dto: CreateProductDto) {
    return this.prisma.product.create({
      data: dto as Prisma.ProductUncheckedCreateInput,
    });
  }

  async update(id: string, dto: UpdateProductDto) {
    const exists = await this.prisma.product.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException(`Product ${id} not found`);
    return this.prisma.product.update({ where: { id }, data: dto as never });
  }

  /** 归档 / 取消归档：存在关联产物的产品用归档隐藏代替删除。 */
  async archive(id: string, archived: boolean) {
    const exists = await this.prisma.product.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException(`Product ${id} not found`);
    await this.prisma.product.update({ where: { id }, data: { archived } });
    return { ok: true };
  }

  async remove(id: string) {
    const exists = await this.prisma.product.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException(`Product ${id} not found`);
    // Chatter 无外键，按引用清理
    await this.prisma.chatterMessage.deleteMany({
      where: { resModel: "product", resId: id },
    });
    await this.prisma.product.delete({ where: { id } });
    return { ok: true };
  }

  // —— PLM：生命周期状态机 ——
  async transition(id: string, to: string, actorId?: string) {
    const p = await this.prisma.product.findUnique({ where: { id } });
    if (!p) throw new NotFoundException(`Product ${id} not found`);
    const from = p.status ?? "requirement";
    const allowed = PRODUCT_TRANSITIONS[from] ?? [];
    if (!allowed.includes(to)) {
      throw new BadRequestException(
        `不允许的状态流转：${PRODUCT_STATUS_LABELS[from] ?? from} → ${PRODUCT_STATUS_LABELS[to] ?? to}`,
      );
    }
    const data: { status: string; releasedAt?: Date; obsoletedAt?: Date } = {
      status: to,
    };
    if (to === "released" && !p.releasedAt) data.releasedAt = new Date();
    if (to === "obsolete") data.obsoletedAt = new Date();
    const updated = await this.prisma.product.update({ where: { id }, data });
    const actor = actorId ? await this.chatter.getActorName(actorId) : "系统";
    await this.chatter.recordEvent(
      id,
      `${actor} 将产品状态由「${PRODUCT_STATUS_LABELS[from] ?? from}」变更为「${PRODUCT_STATUS_LABELS[to] ?? to}」`,
      "product",
    );
    return updated;
  }

  // —— PLM：版本 / 修订 ——
  async getRevisions(id: string) {
    const p = await this.prisma.product.findUnique({ where: { id } });
    if (!p) throw new NotFoundException(`Product ${id} not found`);
    if (!p.partNo) return [p];
    return this.prisma.product.findMany({
      where: { partNo: p.partNo },
      orderBy: { revision: "asc" },
    });
  }

  async createRevision(id: string, actorId?: string) {
    const p = await this.prisma.product.findUnique({ where: { id } });
    if (!p) throw new NotFoundException(`Product ${id} not found`);
    const prevRev = p.revision || "A";
    let nextRev = "A";
    if (/^[A-Z]$/.test(prevRev)) {
      nextRev = String.fromCharCode(prevRev.charCodeAt(0) + 1);
    } else {
      nextRev = `${prevRev}-2`;
    }
    const partNo = p.partNo || `P-${p.id.slice(-6).toUpperCase()}`;
    const created = await this.prisma.product.create({
      data: {
        description: p.description,
        mode: p.mode,
        process: p.process,
        audience: p.audience,
        category: p.category,
        price: p.price,
        costPrice: p.costPrice,
        tax: p.tax,
        image: p.image,
        quantity: p.quantity,
        unit: p.unit,
        isRequirement: false,
        status: "designing",
        partNo,
        revision: nextRev,
        revisionParentId: p.id,
        drawings: p.drawings ?? undefined,
        parentId: null,
      },
    });
    const actor = actorId ? await this.chatter.getActorName(actorId) : "系统";
    await this.chatter.recordEvent(
      created.id,
      `${actor} 基于「${p.description || p.id}」${prevRev} 版升版为 ${nextRev} 版`,
      "product",
    );
    return created;
  }

  // —— PLM：BOM（物料清单） ——
  async getBom(id: string) {
    return this.prisma.bomItem.findMany({
      where: { parentProductId: id },
      orderBy: { position: "asc" },
      include: {
        child: {
          select: {
            id: true,
            name: true,
            description: true,
            image: true,
            partNo: true,
            revision: true,
            status: true,
            unit: true,
          },
        },
      },
    });
  }

  async replaceBom(
    id: string,
    items: {
      childProductId: string;
      quantity: number;
      position?: string;
      note?: string;
    }[],
    actorId?: string,
  ) {
    for (const it of items) {
      if (it.childProductId === id) {
        throw new BadRequestException("BOM 子件不能是产品自身");
      }
    }
    await this.prisma.$transaction([
      this.prisma.bomItem.deleteMany({ where: { parentProductId: id } }),
      this.prisma.bomItem.createMany({
        data: items.map((it) => ({
          parentProductId: id,
          childProductId: it.childProductId,
          quantity: it.quantity,
          position: it.position ?? null,
          note: it.note ?? null,
        })),
      }),
    ]);
    const actor = actorId ? await this.chatter.getActorName(actorId) : "系统";
    await this.chatter.recordEvent(
      id,
      `${actor} 更新了 BOM（共 ${items.length} 个子件）`,
      "product",
    );
    return this.getBom(id);
  }

  async getWhereUsed(id: string) {
    return this.prisma.bomItem.findMany({
      where: { childProductId: id },
      orderBy: { createdAt: "asc" },
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            description: true,
            partNo: true,
            revision: true,
            status: true,
          },
        },
      },
    });
  }

  // —— PLM：审计 / 讨论（复用 Chatter，resModel=product） ——
  listChatter(
    id: string,
    opts?: { limit?: number; before?: string },
  ) {
    return this.chatter.listChatter(id, opts, "product");
  }

  addChatter(id: string, text: string, userId?: string) {
    return this.chatter.addComment(id, text, userId, "product");
  }

  deleteChatter(id: string, msgId: string, userId?: string) {
    return this.chatter.deleteChatter(id, msgId, userId, "product");
  }

  // —— 二期：任务表单 → project_products（产品主档不再归属项目） ——
  /** 某产品的全部阶段产物快照（旧 API 保留，按时间倒序）。 */
  async getArtifacts(productId: string) {
    const exists = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!exists) throw new NotFoundException(`Product ${productId} not found`);
    return this.prisma.productArtifact.findMany({
      where: { productId },
      orderBy: { createdAt: "desc" },
    });
  }

  private toTaskLine(row: TaskProductRow) {
    const extra = (row.processRequirements ?? {}) as Record<string, unknown>;
    const snapshot = row.specs.find((s) => s.note === "task-form")?.payload;
    const str = (key: string) =>
      typeof extra[key] === "string" ? (extra[key] as string) : undefined;
    return {
      id: row.id,
      productId: row.productId ?? undefined,
      name: row.customerProductName ?? "",
      description: row.customRequirements ?? "",
      category: str("category"),
      mode: str("mode"),
      process: str("process"),
      audience: str("audience"),
      unit: str("unit"),
      quantity: row.demandQuantity ?? undefined,
      price: row.targetPrice == null ? undefined : Number(row.targetPrice),
      requirementNo: row.customerProductNo ?? undefined,
      deliveryDate: row.deliveryDate?.toISOString(),
      specVersionId: row.specVersionId ?? undefined,
      specs:
        (snapshot as Record<string, unknown> | undefined) ??
        (extra.specs as Record<string, unknown> | undefined),
    };
  }

  /** 任务表单回填：从 project_products 反查，不再从 products 主档反查。 */
  async listTaskProducts(taskId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: { id: true },
    });
    if (!task) throw new NotFoundException(`Task ${taskId} not found`);
    const rows = await this.prisma.projectProduct.findMany({
      where: { sourceTaskId: taskId, deletedAt: null },
      include: { specs: true },
      orderBy: { createdAt: "asc" },
    });
    return { items: rows.map((row) => this.toTaskLine(row)) };
  }

  /**
   * 「产品需求梳理」任务整表提交：只写 project_products + project_product_specs 快照。
   * 不再写 products 主档，也不再更新 products.project_id 做归属。
   * 全量语义：本次未提交的行软删；溯源 projectId/sourceTaskId 由服务端从 Task 反查。
   */
  async createFromTask(
    taskId: string,
    dto: SubmitTaskProductsDto,
    actorId?: string,
  ) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task) throw new NotFoundException(`Task ${taskId} not found`);
    const stageKey = task.sprintId || "requirement";
    const lines: TaskProductLineDto[] = dto.items ?? [];

    for (const line of lines) {
      if (line.productId) {
        const p = await this.prisma.product.findUnique({
          where: { id: line.productId },
          select: { id: true, deletedAt: true },
        });
        if (!p || p.deletedAt) throw new BadRequestException("引用的产品主档不存在");
      }
      if (line.specVersionId) {
        if (!line.productId) {
          throw new BadRequestException("引用规格版本时必须先引用产品主档");
        }
        const v = await this.prisma.productSpecVersion.findFirst({
          where: { id: line.specVersionId, productId: line.productId },
          select: { id: true },
        });
        if (!v) throw new BadRequestException("规格版本不属于所选产品主档");
      }
    }

    const existing = await this.prisma.projectProduct.findMany({
      where: { sourceTaskId: taskId, deletedAt: null },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((row) => row.id));
    const submittedIds = new Set(
      lines.map((line) => line.id).filter((id): id is string => !!id),
    );
    const result: TaskProductRow[] = [];

    await this.prisma.$transaction(async (tx) => {
      const removed = existing
        .filter((row) => !submittedIds.has(row.id))
        .map((row) => row.id);
      if (removed.length) {
        await tx.projectProduct.updateMany({
          where: { id: { in: removed } },
          data: { status: "removed", deletedAt: new Date() },
        });
      }

      for (const line of lines) {
        const extra = {
          category: line.category ?? null,
          mode: line.mode ?? null,
          process: line.process ?? null,
          audience: line.audience ?? null,
          unit: line.unit ?? null,
          specs: line.specs ?? null,
        };
        const fields = {
          productId: line.productId ?? null,
          customerProductName: line.name,
          customerProductNo: line.requirementNo ?? null,
          specVersionId: line.specVersionId ?? null,
          processRequirements: extra as Prisma.InputJsonValue,
          demandQuantity: line.quantity ?? null,
          targetPrice: line.price ?? null,
          deliveryDate: line.deliveryDate ? new Date(line.deliveryDate) : null,
          customRequirements: line.description ?? null,
          status: "draft",
          deletedAt: null,
        };

        let projectProductId: string;
        if (line.id && existingIds.has(line.id)) {
          await tx.projectProduct.update({
            where: { id: line.id },
            data: fields,
          });
          projectProductId = line.id;
        } else {
          const created = await tx.projectProduct.create({
            data: {
              projectId: task.projectId,
              sourceTaskId: taskId,
              sourceIssueId: null,
              ...fields,
            },
          });
          projectProductId = created.id;
        }

        const payload = JSON.parse(
          JSON.stringify({ ...line, projectId: task.projectId, stageKey }),
        ) as Prisma.InputJsonValue;
        const snapshot = await tx.projectProductSpec.findFirst({
          where: { projectProductId, note: "task-form" },
          select: { id: true },
        });
        if (snapshot) {
          await tx.projectProductSpec.update({
            where: { id: snapshot.id },
            data: { payload },
          });
        } else {
          await tx.projectProductSpec.create({
            data: { projectProductId, payload, note: "task-form" },
          });
        }

        const row = await tx.projectProduct.findUnique({
          where: { id: projectProductId },
          include: { specs: true },
        });
        if (row) result.push(row);
      }
    });

    void actorId;
    return { items: result.map((row) => this.toTaskLine(row)) };
  }
}

type TaskProductRow = Prisma.ProjectProductGetPayload<{
  include: { specs: true };
}>;
