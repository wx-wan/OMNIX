import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { ProductMasterService } from "./product-master.service";
import { nextRequirementNo } from "./product-number";
import {
  CreateProjectProductAttachmentDto,
  CreateProjectProductDto,
  CreateProjectProductSpecDto,
  PromoteProjectProductDto,
  UpdateProjectProductDto,
  UpsertProjectProductProcessesDto,
} from "./dto/product-master.dto";

export type ProjectProductFilters = {
  projectId?: string;
  productId?: string;
  sourceTaskId?: string;
  categoryId?: string;
  status?: string;
  includeRemoved?: boolean;
};

const include = {
  product: {
    select: {
      id: true,
      productNo: true,
      name: true,
      namePending: true,
      activeStatus: true,
      image: true,
      customMode: true,
      processes: true,
      audience: true,
      categoryId: true,
    },
  },
  specVersion: { select: { id: true, versionNo: true, isCurrent: true } },
  specs: { orderBy: { createdAt: "desc" } },
  attachments: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.ProjectProductInclude;

const decorate = <T extends { targetPrice: unknown }>(row: T) => ({
  ...row,
  targetPrice: row.targetPrice == null ? null : Number(row.targetPrice),
});

@Injectable()
export class ProjectProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly master: ProductMasterService,
  ) {}

  private async assertProject(projectId: string) {
    const p = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, customerId: true },
    });
    if (!p) throw new BadRequestException(`项目 ${projectId} 不存在`);
    return p;
  }

  private async assertCategory(categoryId?: string) {
    if (!categoryId) return;
    const c = await this.prisma.productCategory.findUnique({
      where: { id: categoryId },
      select: { id: true, active: true },
    });
    if (!c || !c.active) throw new BadRequestException("产品分类不存在或已停用");
  }

  /** 客户产品编号按客户去重；项目无客户或编号为空时跳过。 */
  private async assertCustomerProductNo(
    customerId: string | null | undefined,
    customerProductNo: string | null | undefined,
    exceptId?: string,
  ) {
    const no = customerProductNo?.trim();
    if (!customerId || !no) return;
    const dup = await this.prisma.projectProduct.findFirst({
      where: {
        customerId,
        customerProductNo: no,
        deletedAt: null,
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (dup) throw new BadRequestException(`客户产品编号 ${no} 在该客户下已存在`);
  }

  private async assertProduct(productId: string) {
    const p = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, deletedAt: true },
    });
    if (!p || p.deletedAt) throw new BadRequestException("产品主档不存在");
  }

  private async assertSpecVersion(productId: string, specVersionId: string) {
    const v = await this.prisma.productSpecVersion.findFirst({
      where: { id: specVersionId, productId },
      select: { id: true },
    });
    if (!v) throw new BadRequestException("规格版本不属于所选产品主档");
  }

  private async assertNoDuplicate(projectId: string, productId: string, exceptId?: string) {
    const dup = await this.prisma.projectProduct.findFirst({
      where: {
        projectId,
        productId,
        deletedAt: null,
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (dup) throw new BadRequestException("该产品已关联到此项目");
  }

  async list(filters: ProjectProductFilters = {}) {
    const where: Prisma.ProjectProductWhereInput = {
      ...(filters.includeRemoved ? {} : { deletedAt: null }),
      ...(filters.projectId ? { projectId: filters.projectId } : {}),
      ...(filters.productId ? { productId: filters.productId } : {}),
      ...(filters.sourceTaskId ? { sourceTaskId: filters.sourceTaskId } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    };
    const rows = await this.prisma.projectProduct.findMany({
      where,
      include,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(decorate);
  }

  async getOne(id: string) {
    const row = await this.prisma.projectProduct.findUnique({
      where: { id },
      include: {
        ...include,
        specs: { orderBy: { createdAt: "desc" } },
        processes: { orderBy: { processKey: "asc" } },
      },
    });
    if (!row) throw new NotFoundException(`ProjectProduct ${id} not found`);
    return decorate(row);
  }

  async create(dto: CreateProjectProductDto, actorId?: string) {
    const project = await this.assertProject(dto.projectId);
    await this.assertCategory(dto.categoryId);
    await this.assertCustomerProductNo(project.customerId, dto.customerProductNo);
    if (dto.productId) await this.assertProduct(dto.productId);
    if (dto.specVersionId) {
      if (!dto.productId) {
        throw new BadRequestException("引用规格版本时必须先引用产品主档");
      }
      await this.assertSpecVersion(dto.productId, dto.specVersionId);
    }
    if (dto.productId) {
      await this.assertNoDuplicate(dto.projectId, dto.productId);
    }
    // 需求编号服务端自增；兼容旧调用方显式传入的编号。
    const customerProductNo =
      dto.customerProductNo?.trim() || (await nextRequirementNo(this.prisma));
    const created = await this.prisma.projectProduct.create({
      data: {
        projectId: dto.projectId,
        productId: dto.productId ?? null,
        categoryId: dto.categoryId ?? null,
        customerId: project.customerId ?? null,
        customerProductName: dto.customerProductName ?? null,
        customerProductNo,
        demandImage: dto.demandImage ?? null,
        specVersionId: dto.specVersionId ?? null,
        processRequirements: (dto.processRequirements ?? {}) as Prisma.InputJsonValue,
        demandQuantity: dto.demandQuantity ?? null,
        targetPrice: dto.targetPrice ?? null,
        deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : null,
        customRequirements: dto.customRequirements ?? null,
        status: "draft",
        sourceTaskId: dto.sourceTaskId ?? null,
        sourceIssueId: dto.sourceIssueId ?? null,
      },
    });
    if (dto.specSnapshot) {
      await this.prisma.projectProductSpec.create({
        data: {
          projectProductId: created.id,
          specVersionId: dto.specVersionId ?? null,
          payload: dto.specSnapshot as Prisma.InputJsonValue,
          note: "initial",
        },
      });
    }
    void actorId;
    return this.getOne(created.id);
  }

  async update(id: string, dto: UpdateProjectProductDto) {
    const existing = await this.prisma.projectProduct.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`ProjectProduct ${id} not found`);
    const effectiveProductId = dto.productId ?? existing.productId;
    await this.assertCategory(dto.categoryId);
    if (dto.customerProductNo !== undefined) {
      await this.assertCustomerProductNo(existing.customerId, dto.customerProductNo, id);
    }
    if (dto.productId) await this.assertProduct(dto.productId);
    if (dto.specVersionId) {
      if (!effectiveProductId) {
        throw new BadRequestException("引用规格版本时必须先引用产品主档");
      }
      await this.assertSpecVersion(effectiveProductId, dto.specVersionId);
    }
    if (dto.productId) {
      await this.assertNoDuplicate(existing.projectId, dto.productId, id);
    }
    const data: Prisma.ProjectProductUncheckedUpdateInput = {
      ...(dto.productId !== undefined ? { productId: dto.productId } : {}),
      ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
      ...(dto.customerProductName !== undefined
        ? { customerProductName: dto.customerProductName }
        : {}),
      ...(dto.customerProductNo !== undefined
        ? { customerProductNo: dto.customerProductNo }
        : {}),
      ...(dto.demandImage !== undefined ? { demandImage: dto.demandImage } : {}),
      ...(dto.specVersionId !== undefined ? { specVersionId: dto.specVersionId } : {}),
      ...(dto.processRequirements !== undefined
        ? { processRequirements: dto.processRequirements as Prisma.InputJsonValue }
        : {}),
      ...(dto.demandQuantity !== undefined ? { demandQuantity: dto.demandQuantity } : {}),
      ...(dto.targetPrice !== undefined ? { targetPrice: dto.targetPrice } : {}),
      ...(dto.deliveryDate !== undefined
        ? { deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : null }
        : {}),
      ...(dto.customRequirements !== undefined
        ? { customRequirements: dto.customRequirements }
        : {}),
      ...(dto.status !== undefined
        ? {
            status: dto.status,
            deletedAt: dto.status === "removed" ? new Date() : null,
          }
        : {}),
    };
    await this.prisma.projectProduct.update({ where: { id }, data });
    if (dto.specSnapshot) {
      await this.prisma.projectProductSpec.create({
        data: {
          projectProductId: id,
          specVersionId: dto.specVersionId ?? existing.specVersionId ?? null,
          payload: dto.specSnapshot as Prisma.InputJsonValue,
          note: "update",
        },
      });
    }
    return this.getOne(id);
  }

  async remove(id: string) {
    const row = await this.prisma.projectProduct.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!row) throw new NotFoundException(`ProjectProduct ${id} not found`);
    await this.prisma.projectProduct.update({
      where: { id },
      data: { status: "removed", deletedAt: new Date() },
    });
    return { ok: true };
  }

  async listSpecSnapshots(id: string) {
    await this.getOne(id);
    return this.prisma.projectProductSpec.findMany({
      where: { projectProductId: id },
      orderBy: { createdAt: "desc" },
    });
  }

  async addSpecSnapshot(id: string, dto: CreateProjectProductSpecDto) {
    const pp = await this.prisma.projectProduct.findUnique({
      where: { id },
      select: { productId: true },
    });
    if (!pp) throw new NotFoundException(`ProjectProduct ${id} not found`);
    if (dto.specVersionId) {
      if (!pp.productId) throw new BadRequestException("项目产品尚未引用产品主档");
      await this.assertSpecVersion(pp.productId, dto.specVersionId);
    }
    return this.prisma.projectProductSpec.create({
      data: {
        projectProductId: id,
        specVersionId: dto.specVersionId ?? null,
        payload: dto.payload as Prisma.InputJsonValue,
        note: dto.note ?? null,
      },
    });
  }

  async listProcesses(id: string) {
    await this.getOne(id);
    return this.prisma.projectProductProcess.findMany({
      where: { projectProductId: id },
      orderBy: { processKey: "asc" },
    });
  }

  async upsertProcesses(id: string, dto: UpsertProjectProductProcessesDto) {
    await this.getOne(id);
    return this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        const existing = await tx.projectProductProcess.findFirst({
          where: { projectProductId: id, processKey: item.processKey },
          select: { id: true },
        });
        const config = (item.config ?? {}) as Prisma.InputJsonValue;
        if (existing) {
          await tx.projectProductProcess.update({
            where: { id: existing.id },
            data: { config },
          });
        } else {
          await tx.projectProductProcess.create({
            data: { projectProductId: id, processKey: item.processKey, config },
          });
        }
      }
      return tx.projectProductProcess.findMany({
        where: { projectProductId: id },
        orderBy: { processKey: "asc" },
      });
    });
  }

  async listAttachments(id: string) {
    await this.getOne(id);
    return this.prisma.projectProductAttachment.findMany({
      where: { projectProductId: id },
      orderBy: { createdAt: "desc" },
    });
  }

  async addAttachment(
    id: string,
    dto: CreateProjectProductAttachmentDto,
    actorId?: string,
  ) {
    await this.getOne(id);
    return this.prisma.projectProductAttachment.create({
      data: {
        projectProductId: id,
        fileType: dto.fileType,
        name: dto.name,
        url: dto.url,
        version: dto.version ?? null,
        remark: dto.remark ?? null,
        uploadedById: actorId ?? null,
      },
    });
  }

  async deleteAttachment(id: string, attachmentId: string) {
    const row = await this.prisma.projectProductAttachment.findFirst({
      where: { id: attachmentId, projectProductId: id },
      select: { id: true },
    });
    if (!row) throw new NotFoundException(`Attachment ${attachmentId} not found`);
    await this.prisma.projectProductAttachment.delete({ where: { id: attachmentId } });
    return { ok: true };
  }

  /** 项目产品沉淀为全局主档时，把最近一张设计单同步到产品「开发信息」。 */
  private async syncDevelopmentInfoFromDesignOrder(projectProductId: string) {
    const order = await this.prisma.designOrder.findFirst({
      where: { projectProductId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        developmentTarget: true,
        details: true,
        status: true,
      },
    });
    const pp = await this.prisma.projectProduct.findUnique({
      where: { id: projectProductId },
      include: { specs: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!order || !pp?.productId) return;

    const req = (pp.processRequirements ?? {}) as Record<string, unknown>;
    const details = (
      order.details && typeof order.details === "object" && !Array.isArray(order.details)
        ? order.details
        : {}
    ) as Record<string, unknown>;
    const packagingSnapshot = (
      pp.specs[0]?.payload && typeof pp.specs[0].payload === "object"
        ? pp.specs[0].payload
        : {}
    ) as Record<string, unknown>;
    const str = (value: unknown) =>
      typeof value === "string" && value.trim() ? value.trim() : null;
    const number = (value: unknown) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    };
    const packagingSize = (
      req.packagingSize && typeof req.packagingSize === "object" ? req.packagingSize : {}
    ) as Record<string, unknown>;
    const attachments: { kind: string; name?: string; url: string }[] = [];
    const collect = (key: string, kind: string) => {
      if (!Array.isArray(details[key])) return;
      for (const item of details[key] as Record<string, unknown>[]) {
        if (item && typeof item.url === "string" && item.url) {
          attachments.push({ kind, ...(item.name ? { name: String(item.name) } : {}), url: item.url });
        }
      }
    };
    collect("threeViews", "three_views_coloring");
    collect("packagingImage", "packaging");
    collect("engravingImage", "engraving");
    collect("otherAttachments", "other");

    await this.prisma.productDevelopmentInfo.upsert({
      where: { productId: pp.productId },
      create: {
        productId: pp.productId,
        developmentTarget: order.developmentTarget,
        colorNo: str(req.colorNo),
        weight: str(req.weight),
        sampleQuantity: number(details.sampleQuantity),
        functionalRequirement: str(req.functionalRequirement),
        acceptanceCriteria: str(req.acceptanceCriteria),
        packagingLength: number(packagingSize.length),
        packagingWidth: number(packagingSize.width),
        packagingHeight: number(packagingSize.height),
        packagingRequirement: str(packagingSnapshot.packagingNote),
        remark: str(details.remark),
        attachments: attachments.length ? (attachments as Prisma.InputJsonValue) : Prisma.JsonNull,
        sourceDesignOrderId: order.id,
        sourceProjectProductId: pp.id,
        status: order.status === "approved" ? "synced" : "draft",
      },
      update: {
        developmentTarget: order.developmentTarget,
        colorNo: str(req.colorNo),
        weight: str(req.weight),
        sampleQuantity: number(details.sampleQuantity),
        functionalRequirement: str(req.functionalRequirement),
        acceptanceCriteria: str(req.acceptanceCriteria),
        packagingLength: number(packagingSize.length),
        packagingWidth: number(packagingSize.width),
        packagingHeight: number(packagingSize.height),
        packagingRequirement: str(packagingSnapshot.packagingNote),
        remark: str(details.remark),
        attachments: attachments.length ? (attachments as Prisma.InputJsonValue) : Prisma.JsonNull,
        sourceDesignOrderId: order.id,
        sourceProjectProductId: pp.id,
        status: order.status === "approved" ? "synced" : "draft",
      },
    });
  }

  /** 项目产品沉淀为全局主档，并把已有项目关联指向新主档。 */
  async promoteToMaster(id: string, dto: PromoteProjectProductDto, actorId?: string) {
    const pp = await this.prisma.projectProduct.findUnique({
      where: { id },
      include: { specs: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!pp) throw new NotFoundException(`ProjectProduct ${id} not found`);
    if (pp.productId) throw new BadRequestException("该项目产品已关联产品主档");

    const master = await this.master.createMaster(dto, actorId);
    if (pp.demandImage) {
      await this.master.addImages(
        master.id,
        { images: [{ url: pp.demandImage, isPrimary: true }] },
        actorId,
      );
    }
    const snapshot = pp.specs[0]?.payload;
    if (snapshot != null) {
      await this.master.createSpecVersion(
        master.id,
        {
          payload: snapshot as Record<string, unknown>,
          setCurrent: true,
          label: "来自项目产品",
        },
        actorId,
      );
    }
    await this.prisma.projectProduct.update({
      where: { id },
      data: { productId: master.id },
    });
    await this.syncDevelopmentInfoFromDesignOrder(id);
    return this.master.getMaster(master.id);
  }
}
