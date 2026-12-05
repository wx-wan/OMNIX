import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma, Product, ProductPackage } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { nextProductNo } from "./product-number";
import {
  BulkProductImagesDto,
  CopyProductMasterDto,
  CreateProductAttachmentDto,
  CreateProductMasterDto,
  CreateSpecVersionDto,
  ReorderProductImagesDto,
  SetActiveStatusDto,
  UpdateProductImageDto,
  UpdateProductMasterDto,
  UpsertProcessConfigsDto,
  UpsertProductPackageDto,
  PRODUCT_PROCESS_KEYS,
} from "./dto/product-master.dto";

export type ProductMasterFilters = {
  q?: string;
  categoryId?: string;
  customMode?: string;
  processes?: string[];
  audience?: string;
  activeStatus?: string;
  ownerId?: string;
  includeArchived?: boolean;
};

const numberOrNull = (value: unknown): number | null =>
  value == null ? null : Number(value);

const serializeProduct = (p: Product) => ({
  ...p,
  price: numberOrNull(p.price),
  costPrice: numberOrNull(p.costPrice),
  tax: numberOrNull(p.tax),
});

const serializePackage = (pkg: ProductPackage | null) =>
  pkg == null
    ? null
    : {
        ...pkg,
        packageLength: numberOrNull(pkg.packageLength),
        packageWidth: numberOrNull(pkg.packageWidth),
        packageHeight: numberOrNull(pkg.packageHeight),
        packageWeight: numberOrNull(pkg.packageWeight),
        cartonLength: numberOrNull(pkg.cartonLength),
        cartonWidth: numberOrNull(pkg.cartonWidth),
        cartonHeight: numberOrNull(pkg.cartonHeight),
        cartonGrossWeight: numberOrNull(pkg.cartonGrossWeight),
        cbm: numberOrNull(pkg.cbm),
      };

const serializeProjectProduct = (pp: Record<string, unknown>) => ({
  ...pp,
  targetPrice: numberOrNull(pp.targetPrice),
});

/** 把嵌套 JSON 摊平成 dot path，便于规格版本逐字段 diff。 */
const flattenPayload = (
  value: unknown,
  prefix = "",
  out: Record<string, unknown> = {},
): Record<string, unknown> => {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length && prefix) out[prefix] = {};
    entries.forEach(([key, child]) =>
      flattenPayload(child, prefix ? `${prefix}.${key}` : key, out),
    );
  } else {
    out[prefix || "$"] = Array.isArray(value) ? JSON.stringify(value) : value;
  }
  return out;
};

@Injectable()
export class ProductMasterService {
  constructor(private readonly prisma: PrismaService) {}

  // ── 公共校验 ────────────────────────────────────────────────────────────
  private async assertProduct(id: string) {
    const p = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!p) throw new NotFoundException(`Product ${id} not found`);
  }

  private async assertCategory(categoryId: string) {
    const c = await this.prisma.productCategory.findUnique({
      where: { id: categoryId },
      select: { id: true, active: true },
    });
    if (!c) throw new BadRequestException("产品分类不存在");
    if (!c.active) throw new BadRequestException("产品分类已停用");
  }

  private async assertOwner(ownerId?: string) {
    if (!ownerId) return;
    const u = await this.prisma.user.findUnique({
      where: { id: ownerId },
      select: { id: true },
    });
    if (!u) throw new BadRequestException("产品负责人不存在");
  }

  private async assertSpecVersion(productId: string, specVersionId?: string) {
    if (!specVersionId) return;
    const v = await this.prisma.productSpecVersion.findFirst({
      where: { id: specVersionId, productId },
      select: { id: true },
    });
    if (!v) throw new BadRequestException("规格版本不属于该产品");
  }

  private async categorySubtreeIds(categoryId: string): Promise<string[]> {
    const all = await this.prisma.productCategory.findMany({
      select: { id: true, parentId: true },
    });
    const children = new Map<string, string[]>();
    all.forEach((c) => {
      if (!c.parentId) return;
      const list = children.get(c.parentId) ?? [];
      list.push(c.id);
      children.set(c.parentId, list);
    });
    const result: string[] = [];
    const stack = [categoryId];
    while (stack.length) {
      const current = stack.pop()!;
      result.push(current);
      stack.push(...(children.get(current) ?? []));
    }
    return [...new Set(result)];
  }

  private validateProcessKeys(keys?: string[]) {
    if (!keys?.length) return;
    const invalid = keys.filter(
      (k) => !PRODUCT_PROCESS_KEYS.includes(k as (typeof PRODUCT_PROCESS_KEYS)[number]),
    );
    if (invalid.length) throw new BadRequestException(`未知工艺：${invalid.join(", ")}`);
  }

  // ── 主档读 ──────────────────────────────────────────────────────────────
  async listMaster(filters: ProductMasterFilters = {}) {
    const categoryIds = filters.categoryId
      ? await this.categorySubtreeIds(filters.categoryId)
      : undefined;
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(filters.includeArchived ? {} : { archived: false }),
      ...(filters.activeStatus ? { activeStatus: filters.activeStatus } : {}),
      ...(filters.customMode ? { customMode: filters.customMode } : {}),
      ...(filters.audience ? { audience: filters.audience } : {}),
      ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
      ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
      ...(filters.processes?.length
        ? { processes: { hasSome: filters.processes } }
        : {}),
      ...(filters.q
        ? {
            OR: [
              { name: { contains: filters.q, mode: "insensitive" } },
              { nameEn: { contains: filters.q, mode: "insensitive" } },
              { productNo: { contains: filters.q, mode: "insensitive" } },
              { modelNo: { contains: filters.q, mode: "insensitive" } },
              { description: { contains: filters.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const items = await this.prisma.product.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      include: {
        categoryRef: { select: { id: true, name: true, active: true } },
        images: {
          where: { isPrimary: true },
          take: 1,
          orderBy: { position: "asc" },
        },
      },
    });
    const ids = items.map((p) => p.id);
    const counts = ids.length
      ? await this.prisma.projectProduct.groupBy({
          by: ["productId"],
          where: { productId: { in: ids }, deletedAt: null },
          _count: { _all: true },
        })
      : [];
    const countMap = new Map(
      counts.map((c) => [c.productId, c._count._all] as const),
    );
    return items.map((p) => ({
      ...serializeProduct(p),
      primaryImage: p.images[0] ?? null,
      category: p.categoryRef,
      projectCount: countMap.get(p.id) ?? 0,
    }));
  }

  async getMaster(id: string) {
    const p = await this.prisma.product.findUnique({
      where: { id },
      include: {
        categoryRef: { select: { id: true, name: true, active: true } },
        images: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
        specVersions: { orderBy: { createdAt: "desc" } },
        processConfigs: { orderBy: { processKey: "asc" } },
        packages: { orderBy: { createdAt: "desc" } },
        attachments: { orderBy: { createdAt: "desc" } },
        developmentInfo: true,
      },
    });
    if (!p) throw new NotFoundException(`Product ${id} not found`);

    const [links, projects, artifacts] = await Promise.all([
      this.prisma.projectProduct.findMany({
        where: { productId: id, deletedAt: null },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.project.findMany({
        where: { id: { in: [...new Set(
          (await this.prisma.projectProduct.findMany({
            where: { productId: id, deletedAt: null },
            select: { projectId: true },
          })).map((l) => l.projectId),
        )] } },
        select: { id: true, name: true, no: true, status: true, stage: true },
      }),
      this.prisma.productArtifact.findMany({
        where: { productId: id },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    const projectMap = new Map(projects.map((pr) => [pr.id, pr]));

    return {
      ...serializeProduct(p),
      category: p.categoryRef,
      images: p.images,
      specVersions: p.specVersions,
      currentSpecVersion:
        p.specVersions.find((v) => v.isCurrent) ?? p.specVersions[0] ?? null,
      processConfigs: p.processConfigs,
      package: serializePackage(p.packages[0] ?? null),
      attachments: p.attachments,
      developmentInfo: p.developmentInfo,
      artifacts,
      projectProducts: links.map((l) => ({
        ...serializeProjectProduct(l as unknown as Record<string, unknown>),
        project: projectMap.get(l.projectId) ?? null,
      })),
      projectCount: links.length,
    };
  }

  async listProductProjects(productId: string) {
    await this.assertProduct(productId);
    return this.prisma.projectProduct.findMany({
      where: { productId, deletedAt: null },
      orderBy: { createdAt: "desc" },
    });
  }

  // ── 主档写 ──────────────────────────────────────────────────────────────
  async createMaster(dto: CreateProductMasterDto, actorId?: string) {
    await this.assertCategory(dto.categoryId);
    await this.assertOwner(dto.ownerId);
    this.validateProcessKeys(dto.processes);
    const id = await this.prisma.$transaction(async (tx) => {
      const productNo = await nextProductNo(tx);
      const created = await tx.product.create({
        data: {
          productNo,
          name: dto.name.trim(),
          nameEn: dto.nameEn ?? null,
          modelNo: dto.modelNo ?? null,
          categoryId: dto.categoryId,
          customMode: dto.customMode ?? null,
          productSource: dto.productSource ?? null,
          processes: dto.processes ?? [],
          audience: dto.audience ?? null,
          tags: dto.tags ?? [],
          description: dto.description ?? null,
          activeStatus: dto.activeStatus ?? "draft",
          ownerId: dto.ownerId ?? null,
          referenceMoq: dto.referenceMoq ?? null,
          referenceLeadTimeDays: dto.referenceLeadTimeDays ?? null,
          namePending: false,
          createdBy: actorId ?? null,
        },
      });
      return created.id;
    });
    return this.getMaster(id);
  }

  async updateMaster(id: string, dto: UpdateProductMasterDto, actorId?: string) {
    await this.assertProduct(id);
    if (dto.categoryId) await this.assertCategory(dto.categoryId);
    if (dto.ownerId) await this.assertOwner(dto.ownerId);
    this.validateProcessKeys(dto.processes);
    const data: Prisma.ProductUncheckedUpdateInput = {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
      ...(dto.modelNo !== undefined ? { modelNo: dto.modelNo } : {}),
      ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
      ...(dto.customMode !== undefined ? { customMode: dto.customMode } : {}),
      ...(dto.productSource !== undefined ? { productSource: dto.productSource } : {}),
      ...(dto.processes !== undefined ? { processes: dto.processes } : {}),
      ...(dto.audience !== undefined ? { audience: dto.audience } : {}),
      ...(dto.tags !== undefined ? { tags: dto.tags } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.activeStatus !== undefined ? { activeStatus: dto.activeStatus } : {}),
      ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
      ...(dto.referenceMoq !== undefined ? { referenceMoq: dto.referenceMoq } : {}),
      ...(dto.referenceLeadTimeDays !== undefined
        ? { referenceLeadTimeDays: dto.referenceLeadTimeDays }
        : {}),
      ...(dto.name !== undefined ? { namePending: !dto.name.trim() } : {}),
      updatedBy: actorId ?? null,
    };
    await this.prisma.product.update({ where: { id }, data });
    return this.getMaster(id);
  }

  async setActiveStatus(id: string, dto: SetActiveStatusDto, actorId?: string) {
    await this.assertProduct(id);
    const updated = await this.prisma.product.update({
      where: { id },
      data: { activeStatus: dto.activeStatus, updatedBy: actorId ?? null },
      select: { id: true, activeStatus: true },
    });
    return updated;
  }

  /** 复制主档：新编号 + 图片 + 规格版本 + 工艺配置 + 包装 + 附件；不复制项目关联。 */
  async copyMaster(id: string, dto: CopyProductMasterDto, actorId?: string) {
    const source = await this.prisma.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { position: "asc" } },
        specVersions: true,
        processConfigs: true,
        packages: true,
        attachments: true,
      },
    });
    if (!source) throw new NotFoundException(`Product ${id} not found`);
    const name = dto.name?.trim() || source.name?.trim() || null;
    const newId = await this.prisma.$transaction(async (tx) => {
      const productNo = await nextProductNo(tx);
      const created = await tx.product.create({
        data: {
          productNo,
          name,
          namePending: !name,
          nameEn: source.nameEn,
          modelNo: source.modelNo,
          categoryId: source.categoryId,
          customMode: source.customMode,
          productSource: source.productSource,
          processes: source.processes,
          audience: source.audience,
          tags: source.tags,
          description: source.description,
          activeStatus: "draft",
          ownerId: source.ownerId,
          referenceMoq: source.referenceMoq,
          referenceLeadTimeDays: source.referenceLeadTimeDays,
          createdBy: actorId ?? null,
        },
      });

      for (const img of source.images) {
        await tx.productImage.create({
          data: {
            productId: created.id,
            url: img.url,
            fileName: img.fileName,
            mime: img.mime,
            size: img.size,
            kind: img.kind,
            isPrimary: img.isPrimary,
            position: img.position,
            description: img.description,
            uploadedById: actorId ?? img.uploadedById,
          },
        });
      }

      const versionMap = new Map<string, string>();
      for (const v of source.specVersions) {
        const nv = await tx.productSpecVersion.create({
          data: {
            productId: created.id,
            versionNo: v.versionNo,
            label: v.label,
            status: v.status,
            isCurrent: v.isCurrent,
            payload: v.payload as Prisma.InputJsonValue,
            changeNote: v.changeNote,
            createdById: actorId ?? v.createdById,
          },
        });
        versionMap.set(v.id, nv.id);
      }

      for (const c of source.processConfigs) {
        await tx.productProcessConfig.create({
          data: {
            productId: created.id,
            specVersionId: c.specVersionId
              ? versionMap.get(c.specVersionId) ?? null
              : null,
            processKey: c.processKey,
            config: c.config as Prisma.InputJsonValue,
          },
        });
      }

      for (const pkg of source.packages) {
        await tx.productPackage.create({
          data: {
            productId: created.id,
            specVersionId: pkg.specVersionId
              ? versionMap.get(pkg.specVersionId) ?? null
              : null,
            packagingMethod: pkg.packagingMethod,
            packageLength: pkg.packageLength,
            packageWidth: pkg.packageWidth,
            packageHeight: pkg.packageHeight,
            packageWeight: pkg.packageWeight,
            cartonQuantity: pkg.cartonQuantity,
            cartonLength: pkg.cartonLength,
            cartonWidth: pkg.cartonWidth,
            cartonHeight: pkg.cartonHeight,
            cartonGrossWeight: pkg.cartonGrossWeight,
            cbm: pkg.cbm,
          },
        });
      }

      for (const a of source.attachments) {
        await tx.productAttachment.create({
          data: {
            productId: created.id,
            fileType: a.fileType,
            name: a.name,
            url: a.url,
            version: a.version,
            remark: a.remark,
            uploadedById: actorId ?? a.uploadedById,
          },
        });
      }
      return created.id;
    });
    return this.getMaster(newId);
  }

  // ── 产品图片 ────────────────────────────────────────────────────────────
  async listImages(productId: string) {
    await this.assertProduct(productId);
    return this.prisma.productImage.findMany({
      where: { productId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
  }

  async addImages(productId: string, dto: BulkProductImagesDto, actorId?: string) {
    await this.assertProduct(productId);
    if (!dto.images.length) return this.listImages(productId);
    const agg = await this.prisma.productImage.aggregate({
      where: { productId },
      _max: { position: true },
    });
    const hasPrimary = await this.prisma.productImage.count({
      where: { productId, isPrimary: true },
    });
    let primaryIndex = dto.images.findIndex((img) => img.isPrimary === true);
    if (primaryIndex < 0 && !hasPrimary) primaryIndex = 0;

    return this.prisma.$transaction(async (tx) => {
      if (primaryIndex >= 0) {
        await tx.productImage.updateMany({
          where: { productId },
          data: { isPrimary: false },
        });
      }
      for (let i = 0; i < dto.images.length; i += 1) {
        const img = dto.images[i];
        const isPrimary = i === primaryIndex;
        await tx.productImage.create({
          data: {
            productId,
            url: img.url,
            fileName: img.fileName ?? null,
            mime: img.mime ?? null,
            size: img.size ?? null,
            kind: isPrimary ? "main" : "angle",
            isPrimary,
            position: (agg._max.position ?? -1) + i + 1,
            description: img.description ?? null,
            uploadedById: actorId ?? null,
          },
        });
      }
      return tx.productImage.findMany({
        where: { productId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      });
    });
  }

  private async assertImage(productId: string, imageId: string) {
    const img = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!img) throw new NotFoundException(`Product image ${imageId} not found`);
    return img;
  }

  private async ensurePrimaryExists(tx: Prisma.TransactionClient, productId: string) {
    const count = await tx.productImage.count({
      where: { productId, isPrimary: true },
    });
    if (count) return;
    const first = await tx.productImage.findFirst({
      where: { productId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    if (first) {
      await tx.productImage.update({
        where: { id: first.id },
        data: { isPrimary: true, kind: "main" },
      });
    }
  }

  async updateImage(
    productId: string,
    imageId: string,
    dto: UpdateProductImageDto,
  ) {
    const img = await this.assertImage(productId, imageId);
    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary === true) {
        await tx.productImage.updateMany({
          where: { productId },
          data: { isPrimary: false },
        });
      }
      await tx.productImage.update({
        where: { id: imageId },
        data: {
          ...(dto.url !== undefined ? { url: dto.url } : {}),
          ...(dto.fileName !== undefined ? { fileName: dto.fileName } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.isPrimary !== undefined
            ? { isPrimary: dto.isPrimary, kind: dto.isPrimary ? "main" : "angle" }
            : {}),
        },
      });
      if (img.isPrimary && dto.isPrimary === false) {
        await this.ensurePrimaryExists(tx, productId);
      }
      return tx.productImage.findMany({
        where: { productId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      });
    });
  }

  async setPrimaryImage(productId: string, imageId: string) {
    await this.assertImage(productId, imageId);
    return this.prisma.$transaction(async (tx) => {
      await tx.productImage.updateMany({
        where: { productId },
        data: { isPrimary: false },
      });
      await tx.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true, kind: "main" },
      });
      return tx.productImage.findMany({
        where: { productId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      });
    });
  }

  async deleteImage(productId: string, imageId: string) {
    const img = await this.assertImage(productId, imageId);
    return this.prisma.$transaction(async (tx) => {
      await tx.productImage.delete({ where: { id: imageId } });
      if (img.isPrimary) await this.ensurePrimaryExists(tx, productId);
      return tx.productImage.findMany({
        where: { productId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      });
    });
  }

  async reorderImages(productId: string, dto: ReorderProductImagesDto) {
    await this.assertProduct(productId);
    if (!dto.ids.length) return this.listImages(productId);
    const owned = await this.prisma.productImage.findMany({
      where: { productId, id: { in: dto.ids } },
      select: { id: true },
    });
    if (owned.length !== dto.ids.length) {
      throw new BadRequestException("图片排序列表包含不属于该产品的图片");
    }
    return this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < dto.ids.length; i += 1) {
        await tx.productImage.update({
          where: { id: dto.ids[i] },
          data: { position: i },
        });
      }
      return tx.productImage.findMany({
        where: { productId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      });
    });
  }

  // ── 规格版本 ────────────────────────────────────────────────────────────
  async listSpecVersions(productId: string) {
    await this.assertProduct(productId);
    return this.prisma.productSpecVersion.findMany({
      where: { productId },
      orderBy: { createdAt: "desc" },
    });
  }

  async createSpecVersion(
    productId: string,
    dto: CreateSpecVersionDto,
    actorId?: string,
  ) {
    await this.assertProduct(productId);
    if (dto.fromCurrent) {
      const current = await this.prisma.productSpecVersion.findFirst({
        where: { productId, isCurrent: true },
      });
      if (current) dto.payload = current.payload as Record<string, unknown>;
    }
    const count = await this.prisma.productSpecVersion.count({ where: { productId } });
    const versionNo = `V${count + 1}.0`;
    return this.prisma.$transaction(async (tx) => {
      if (dto.setCurrent) {
        await tx.productSpecVersion.updateMany({
          where: { productId },
          data: { isCurrent: false, status: "superseded" },
        });
      }
      return tx.productSpecVersion.create({
        data: {
          productId,
          versionNo,
          label: dto.label ?? null,
          status: dto.setCurrent ? "effective" : "draft",
          isCurrent: dto.setCurrent ?? false,
          payload: (dto.payload ?? {}) as Prisma.InputJsonValue,
          changeNote: dto.changeNote ?? null,
          createdById: actorId ?? null,
        },
      });
    });
  }

  async setCurrentSpecVersion(productId: string, versionId: string) {
    await this.assertProduct(productId);
    await this.assertSpecVersion(productId, versionId);
    return this.prisma.$transaction(async (tx) => {
      await tx.productSpecVersion.updateMany({
        where: { productId },
        data: { isCurrent: false, status: "superseded" },
      });
      await tx.productSpecVersion.update({
        where: { id: versionId },
        data: { isCurrent: true, status: "effective" },
      });
      await tx.productPackage.updateMany({
        where: { productId },
        data: { specVersionId: versionId },
      });
      return tx.productSpecVersion.findMany({
        where: { productId },
        orderBy: { createdAt: "desc" },
      });
    });
  }

  async diffSpecVersions(productId: string, fromId: string, toId: string) {
    await this.assertProduct(productId);
    const [from, to] = await Promise.all([
      this.prisma.productSpecVersion.findFirst({ where: { id: fromId, productId } }),
      this.prisma.productSpecVersion.findFirst({ where: { id: toId, productId } }),
    ]);
    if (!from || !to) throw new NotFoundException("规格版本不存在或不属于该产品");
    const a = flattenPayload(from.payload);
    const b = flattenPayload(to.payload);
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
    const changes = keys
      .map((path) => {
        const left = a[path];
        const right = b[path];
        const kind =
          !(path in a) ? "added" : !(path in b) ? "removed" :
          JSON.stringify(left) === JSON.stringify(right) ? "unchanged" : "changed";
        return { path, from: left ?? null, to: right ?? null, kind };
      })
      .filter((c) => c.kind !== "unchanged");
    return {
      from: { id: from.id, versionNo: from.versionNo, label: from.label },
      to: { id: to.id, versionNo: to.versionNo, label: to.label },
      changes,
    };
  }

  // ── 工艺配置 ────────────────────────────────────────────────────────────
  async listProcessConfigs(productId: string) {
    await this.assertProduct(productId);
    return this.prisma.productProcessConfig.findMany({
      where: { productId },
      orderBy: { processKey: "asc" },
    });
  }

  async upsertProcessConfigs(productId: string, dto: UpsertProcessConfigsDto) {
    await this.assertProduct(productId);
    await this.assertSpecVersion(productId, dto.specVersionId);
    this.validateProcessKeys(dto.items.map((i) => i.processKey));
    const specVersionId = dto.specVersionId ?? null;
    return this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        const existing = await tx.productProcessConfig.findFirst({
          where: { productId, processKey: item.processKey, specVersionId },
          select: { id: true },
        });
        const config = (item.config ?? {}) as Prisma.InputJsonValue;
        if (existing) {
          await tx.productProcessConfig.update({
            where: { id: existing.id },
            data: { config },
          });
        } else {
          await tx.productProcessConfig.create({
            data: {
              productId,
              specVersionId,
              processKey: item.processKey,
              config,
            },
          });
        }
      }
      return tx.productProcessConfig.findMany({
        where: { productId },
        orderBy: { processKey: "asc" },
      });
    });
  }

  // ── 包装信息 ────────────────────────────────────────────────────────────
  async getPackage(productId: string) {
    await this.assertProduct(productId);
    const pkg = await this.prisma.productPackage.findFirst({
      where: { productId },
      orderBy: { createdAt: "desc" },
    });
    return serializePackage(pkg);
  }

  async upsertPackage(productId: string, dto: UpsertProductPackageDto) {
    await this.assertProduct(productId);
    await this.assertSpecVersion(productId, dto.specVersionId);
    const specVersionId = dto.specVersionId ?? null;
    const cbm =
      dto.cartonLength != null && dto.cartonWidth != null && dto.cartonHeight != null
        ? (dto.cartonLength * dto.cartonWidth * dto.cartonHeight) / 1_000_000
        : null;
    const data: Prisma.ProductPackageUncheckedCreateInput = {
      productId,
      specVersionId,
      packagingMethod: dto.packagingMethod ?? null,
      packageLength: dto.packageLength ?? null,
      packageWidth: dto.packageWidth ?? null,
      packageHeight: dto.packageHeight ?? null,
      packageWeight: dto.packageWeight ?? null,
      cartonQuantity: dto.cartonQuantity ?? null,
      cartonLength: dto.cartonLength ?? null,
      cartonWidth: dto.cartonWidth ?? null,
      cartonHeight: dto.cartonHeight ?? null,
      cartonGrossWeight: dto.cartonGrossWeight ?? null,
      cbm,
    };
    const existing = await this.prisma.productPackage.findFirst({
      where: { productId, specVersionId },
      select: { id: true },
    });
    const saved = existing
      ? await this.prisma.productPackage.update({ where: { id: existing.id }, data })
      : await this.prisma.productPackage.create({ data });
    return serializePackage(saved);
  }

  // ── 文件资料 ────────────────────────────────────────────────────────────
  async listAttachments(productId: string) {
    await this.assertProduct(productId);
    return this.prisma.productAttachment.findMany({
      where: { productId },
      orderBy: { createdAt: "desc" },
    });
  }

  async addAttachment(
    productId: string,
    dto: CreateProductAttachmentDto,
    actorId?: string,
  ) {
    await this.assertProduct(productId);
    return this.prisma.productAttachment.create({
      data: {
        productId,
        fileType: dto.fileType,
        name: dto.name,
        url: dto.url,
        version: dto.version ?? null,
        remark: dto.remark ?? null,
        uploadedById: actorId ?? null,
      },
    });
  }

  async deleteAttachment(productId: string, attachmentId: string) {
    const row = await this.prisma.productAttachment.findFirst({
      where: { id: attachmentId, productId },
      select: { id: true },
    });
    if (!row) throw new NotFoundException(`Attachment ${attachmentId} not found`);
    await this.prisma.productAttachment.delete({ where: { id: attachmentId } });
    return { ok: true };
  }
}
