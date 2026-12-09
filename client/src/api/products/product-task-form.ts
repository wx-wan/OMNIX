/**
 * 「产品需求梳理」任务表单适配器（V2）。
 * 只写 project_products + project_product_specs + project_product_attachments；
 * 需求名称/品类/工艺方向/数量/目标价/交期在需求阶段确认，主档字段不双写。
 */
import { deleteFetcher, getFetcher, postFetcher } from "@/api/global-fetcher";
import { updateProjectProduct, type ProjectProductLinkRecord } from "./product-master";

export type RequirementAttachmentLine = {
  id?: string;
  fileType: string;
  name: string;
  url: string;
  version?: string | null;
  remark?: string | null;
};

export type ProductRequirementLine = {
  id?: string;
  /** 仅前端列表 key（新增行动画用），不提交后端。 */
  localKey?: string;
  productId?: string;
  name: string;
  description: string;
  categoryId: string;
  /** 自由文本品类（需求阶段手填，不写分类树 id）。 */
  category?: string;
  customMode: string;
  processes: string[];
  material: string;
  materialColor: string;
  colorNo: string;
  hardness: string;
  qualityRequirement: string;
  weight: string;
  functionalRequirement: string;
  acceptanceCriteria: string;
  length: string;
  width: string;
  height: string;
  thickness: string;
  packagingLength: string;
  packagingWidth: string;
  packagingHeight: string;
  logoImage: string;
  logoImages: string[];
  logoNote: string;
  accessoriesNote: string;
  audience: string;
  packagingMethod: string;
  packagingNote: string;
  quantity: string;
  unit: string;
  price: string;
  priceCurrency: string;
  deliveryDate: string;
  demandImage?: string;
  demandImages: string[];
  similarImage?: string;
  similarImages: string[];
  packagingImage?: string;
  packagingImages: string[];
  attachments: RequirementAttachmentLine[];
};

/** 服务端 /tasks/:id/products 返回的一条项目产品行。 */
export type TaskProductLine = {
  id: string;
  productId?: string;
  name: string;
  description?: string;
  categoryId?: string;
  category?: string;
  customMode?: string;
  modelNo?: string;
  processes?: string[];
  material?: string;
  materialColor?: string;
  colorNo?: string;
  hardness?: string;
  qualityRequirement?: string;
  weight?: string;
  functionalRequirement?: string;
  acceptanceCriteria?: string;
  length?: string;
  width?: string;
  height?: string;
  thickness?: string;
  packagingSize?: { length?: string; width?: string; height?: string };
  logoImage?: string;
  logoImages?: string[];
  logoNote?: string;
  accessoriesNote?: string;
  audience?: string;
  unit?: string;
  quantity?: number;
  price?: number;
  priceCurrency?: string;
  requirementNo?: string;
  deliveryDate?: string;
  demandImage?: string;
  demandImages?: string[];
  similarImage?: string;
  similarImages?: string[];
  packagingImage?: string;
  packagingImages?: string[];
  certificationType?: string;
  certificationNote?: string;
  packagingMethod?: string;
  packagingNote?: string;
  specVersionId?: string;
  specs?: Record<string, unknown>;
  attachments?: RequirementAttachmentLine[];
};

export const emptyProductLine = (): ProductRequirementLine => ({
  name: "",
  description: "",
  categoryId: "",
  category: "",
  customMode: "",
  processes: [],
  material: "",
  materialColor: "",
  colorNo: "",
  hardness: "",
  qualityRequirement: "",
  weight: "",
  functionalRequirement: "",
  acceptanceCriteria: "",
  length: "",
  width: "",
  height: "",
  thickness: "",
  packagingLength: "",
  packagingWidth: "",
  packagingHeight: "",
  logoImage: "",
  logoImages: [],
  logoNote: "",
  accessoriesNote: "",
  audience: "",
  packagingMethod: "",
  packagingNote: "",
  quantity: "",
  unit: "pcs",
  price: "",
  priceCurrency: "CNY",
  deliveryDate: "",
  demandImage: "",
  demandImages: [],
  similarImage: "",
  similarImages: [],
  packagingImage: "",
  packagingImages: [],
  attachments: [],
});

export function toProductLine(row: TaskProductLine): ProductRequirementLine {
  const specs = (row.specs ?? {}) as Record<string, unknown>;
  const snapStr = (key: string) =>
    typeof specs[key] === "string" ? (specs[key] as string) : "";
  const snapImages = (key: string) =>
    Array.isArray(specs[key])
      ? (specs[key] as unknown[]).filter((item): item is string => typeof item === "string")
      : [];
  const images = (fromRow: string[] | undefined, key: string, legacy?: string) => {
    const rowImages = (fromRow ?? []).filter(Boolean);
    if (rowImages.length) return rowImages;
    const snapshotImages = snapImages(key);
    if (snapshotImages.length) return snapshotImages;
    return legacy ? [legacy] : [];
  };
  return {
    id: row.id,
    productId: row.productId || undefined,
    name: row.name ?? "",
    description: row.description ?? "",
    categoryId: row.categoryId ?? "",
    category: row.category ?? "",
    customMode: row.customMode ?? "",
    processes: row.processes ?? [],
    material: row.material ?? "",
    materialColor: row.materialColor ?? "",
    colorNo: row.colorNo ?? "",
    hardness: row.hardness ?? "",
    qualityRequirement: row.qualityRequirement ?? snapStr("qualityRequirement"),
    weight: row.weight ?? "",
    functionalRequirement: row.functionalRequirement ?? "",
    acceptanceCriteria: row.acceptanceCriteria ?? "",
    length: row.length ?? "",
    width: row.width ?? "",
    height: row.height ?? "",
    thickness: row.thickness ?? "",
    packagingLength: row.packagingSize?.length ?? "",
    packagingWidth: row.packagingSize?.width ?? "",
    packagingHeight: row.packagingSize?.height ?? "",
    logoImage: row.logoImage ?? snapStr("logoImage"),
    logoImages: images(row.logoImages, "logoImages", row.logoImage ?? snapStr("logoImage")),
    logoNote: row.logoNote ?? "",
    accessoriesNote: row.accessoriesNote ?? "",
    audience: row.audience ?? "",
    packagingMethod: row.packagingMethod ?? snapStr("packagingMethod"),
    packagingNote: row.packagingNote ?? snapStr("packagingNote"),
    quantity: row.quantity == null ? "" : String(row.quantity),
    unit: row.unit ?? "pcs",
    price: row.price == null ? "" : String(row.price),
    priceCurrency: row.priceCurrency ?? snapStr("priceCurrency") ?? "CNY",
    deliveryDate: row.deliveryDate?.slice(0, 10) ?? "",
    demandImage: row.demandImage ?? snapStr("demandImage"),
    demandImages: images(row.demandImages, "demandImages", row.demandImage ?? snapStr("demandImage")),
    similarImage: row.similarImage ?? snapStr("similarImage"),
    similarImages: images(row.similarImages, "similarImages", row.similarImage ?? snapStr("similarImage")),
    packagingImage: row.packagingImage ?? snapStr("packagingImage"),
    packagingImages: images(row.packagingImages, "packagingImages", row.packagingImage ?? snapStr("packagingImage")),
    attachments: row.attachments ?? [],
  };
}

export async function loadTaskProductLines(
  taskId: string,
): Promise<ProductRequirementLine[]> {
  const result = (await getFetcher(`/api/tasks/${taskId}/products`)) as {
    items?: TaskProductLine[];
  };
  return (result.items ?? []).map(toProductLine);
}

const numberOrUndefined = (value: string) => {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export type RequirementFormIntent = "draft" | "completed" | "skipped" | "cancelled";

export async function submitProductRequirementForm(
  lines: ProductRequirementLine[],
  taskId: string,
  intent: RequirementFormIntent = "draft",
): Promise<{ items: TaskProductLine[] }> {
  const items = lines.map((line) => ({
    ...(line.id ? { id: line.id } : {}),
    ...(line.productId ? { productId: line.productId } : {}),
    name: line.name.trim(),
    description: line.description.trim() || undefined,
    categoryId: line.categoryId || undefined,
    category: line.category?.trim() || undefined,
    customMode: line.customMode || undefined,
    processes: line.processes,
    processRequirements: {
      material: line.material || undefined,
      materialColor: line.materialColor || undefined,
      colorNo: line.colorNo || undefined,
      hardness: line.hardness || undefined,
      qualityRequirement: line.qualityRequirement || undefined,
      weight: line.weight || undefined,
      priceCurrency: line.priceCurrency,
      functionalRequirement: line.functionalRequirement || undefined,
      acceptanceCriteria: line.acceptanceCriteria || undefined,
      size: {
        length: line.length || undefined,
        width: line.width || undefined,
        height: line.height || undefined,
        thickness: line.thickness || undefined,
      },
      packagingSize: {
        length: line.packagingLength || undefined,
        width: line.packagingWidth || undefined,
        height: line.packagingHeight || undefined,
      },
      logoImage: line.logoImages[0] || line.logoImage || undefined,
      logoImages: line.logoImages.length ? line.logoImages : undefined,
      logoNote: line.logoNote || undefined,
      accessoriesNote: line.accessoriesNote || undefined,
      similarImage: line.similarImages[0] || line.similarImage || undefined,
      similarImages: line.similarImages.length ? line.similarImages : undefined,
      packagingImage: line.packagingImages[0] || line.packagingImage || undefined,
      packagingImages: line.packagingImages.length ? line.packagingImages : undefined,
      demandImage: line.demandImages[0] || line.demandImage || undefined,
      demandImages: line.demandImages.length ? line.demandImages : undefined,
    },
    audience: line.audience || undefined,
    unit: line.unit,
    quantity: numberOrUndefined(line.quantity),
    price: numberOrUndefined(line.price),
    deliveryDate: line.deliveryDate || undefined,
    demandImage: line.demandImages[0] || line.demandImage || undefined,
    packagingMethod: line.packagingMethod || undefined,
    packagingNote: line.packagingNote.trim() || undefined,
    attachments: line.attachments.map((file) => ({
      fileType: file.fileType,
      name: file.name,
      url: file.url,
      ...(file.version ? { version: file.version } : {}),
      ...(file.remark ? { remark: file.remark } : {}),
    })),
  }));
  return (await postFetcher(`/api/tasks/${taskId}/products`, {
    items,
    intent,
  })) as { items: TaskProductLine[] };
}

/* ── 项目产品 → 需求表单行（侧弹复用完整需求表单时回填） ─────────────── */

const requirementStr = (value: unknown) => (typeof value === "string" ? value : "");

const requirementImages = (value: unknown, legacy?: string) => {
  const list = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
  if (list.length) return list;
  return legacy ? [legacy] : [];
};

/** 把一条项目产品（ProjectProductLinkRecord）映射为完整需求表单行，读取口径与后端 toTaskLine 一致。 */
export function projectProductToRequirementLine(
  pp: ProjectProductLinkRecord,
): ProductRequirementLine {
  const req = (pp.processRequirements ?? {}) as Record<string, unknown>;
  const specs = pp.specs ?? [];
  const snapshot = (
    specs.find((item) => item.note === "task-form")?.payload ??
    (req.specs && typeof req.specs === "object" && !Array.isArray(req.specs)
      ? (req.specs as Record<string, unknown>)
      : {})
  ) as Record<string, unknown>;
  const str = (key: string) => requirementStr(req[key]);
  const snapStr = (key: string) => requirementStr(snapshot[key]);
  const size = (req.size && typeof req.size === "object" ? req.size : {}) as Record<string, unknown>;
  const sizeStr = (key: string) => requirementStr(size[key]);
  const packagingSize = (
    req.packagingSize && typeof req.packagingSize === "object" ? req.packagingSize : {}
  ) as Record<string, unknown>;
  const packagingStr = (key: string) => requirementStr(packagingSize[key]);

  const processes = new Set<string>([
    ...(Array.isArray(req.processes) ? (req.processes as string[]) : []),
    ...(pp.processes?.map((item) => item.processKey) ?? []),
    ...(pp.product?.processes ?? []),
  ]);

  const demandImage = pp.demandImage ?? snapStr("demandImage");
  const logoImage = str("logoImage") || snapStr("logoImage");
  const similarImage = str("similarImage") || snapStr("similarImage");
  const packagingImage = str("packagingImage") || snapStr("packagingImage");

  return {
    id: pp.id,
    productId: pp.productId ?? undefined,
    name: pp.customerProductName || pp.product?.name || "",
    description: pp.customRequirements ?? "",
    categoryId: pp.categoryId ?? "",
    category: str("category"),
    customMode: str("customMode") || str("mode") || pp.product?.customMode || "",
    processes: [...processes],
    material: str("material"),
    materialColor: str("materialColor"),
    colorNo: str("colorNo"),
    hardness: str("hardness"),
    qualityRequirement: str("qualityRequirement"),
    weight: str("weight"),
    functionalRequirement: str("functionalRequirement"),
    acceptanceCriteria: str("acceptanceCriteria"),
    length: sizeStr("length"),
    width: sizeStr("width"),
    height: sizeStr("height"),
    thickness: sizeStr("thickness"),
    packagingLength: packagingStr("length"),
    packagingWidth: packagingStr("width"),
    packagingHeight: packagingStr("height"),
    logoImage: logoImage || "",
    logoImages: requirementImages(req.logoImages, logoImage || undefined),
    logoNote: str("logoNote"),
    accessoriesNote: str("accessoriesNote"),
    audience: str("audience") || pp.product?.audience || "",
    packagingMethod: snapStr("packagingMethod"),
    packagingNote: snapStr("packagingNote"),
    quantity: pp.demandQuantity == null ? "" : String(pp.demandQuantity),
    unit: str("unit") || "pcs",
    price: pp.targetPrice == null ? "" : String(pp.targetPrice),
    priceCurrency: str("priceCurrency") || "CNY",
    deliveryDate: pp.deliveryDate?.slice(0, 10) ?? "",
    demandImage: demandImage ?? "",
    demandImages: requirementImages(req.demandImages, demandImage ?? undefined),
    similarImage: similarImage ?? "",
    similarImages: requirementImages(req.similarImages, similarImage ?? undefined),
    packagingImage: packagingImage ?? "",
    packagingImages: requirementImages(req.packagingImages, packagingImage ?? undefined),
    attachments: (pp.attachments ?? []).map((file) => ({
      id: file.id,
      fileType: file.fileType,
      name: file.name,
      url: file.url,
      ...(file.version ? { version: file.version } : {}),
      ...(file.remark ? { remark: file.remark } : {}),
    })),
  };
}

const strOrNull = (value?: string) => (value && value.trim() ? value.trim() : null);
const numOrNull = (value?: string) => {
  if (!value || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** 需求表单行 → updateProjectProduct 载荷（单行增量，不触发整表软删）。 */
export function projectProductUpdatePayload(
  line: ProductRequirementLine,
): Record<string, unknown> {
  return {
    categoryId: line.categoryId || null,
    customerProductName: line.name.trim(),
    demandImage: line.demandImages[0] || line.demandImage || null,
    customRequirements: strOrNull(line.description),
    demandQuantity: numOrNull(line.quantity),
    targetPrice: numOrNull(line.price),
    deliveryDate: strOrNull(line.deliveryDate),
    processRequirements: {
      category: strOrNull(line.category),
      customMode: strOrNull(line.customMode),
      processes: line.processes,
      audience: strOrNull(line.audience),
      unit: line.unit || "pcs",
      material: strOrNull(line.material),
      materialColor: strOrNull(line.materialColor),
      colorNo: strOrNull(line.colorNo),
      hardness: strOrNull(line.hardness),
      qualityRequirement: strOrNull(line.qualityRequirement),
      weight: strOrNull(line.weight),
      priceCurrency: line.priceCurrency || "CNY",
      functionalRequirement: strOrNull(line.functionalRequirement),
      acceptanceCriteria: strOrNull(line.acceptanceCriteria),
      size: {
        length: strOrNull(line.length),
        width: strOrNull(line.width),
        height: strOrNull(line.height),
        thickness: strOrNull(line.thickness),
      },
      packagingSize: {
        length: strOrNull(line.packagingLength),
        width: strOrNull(line.packagingWidth),
        height: strOrNull(line.packagingHeight),
      },
      logoImage: line.logoImages[0] || null,
      logoImages: line.logoImages,
      logoNote: strOrNull(line.logoNote),
      accessoriesNote: strOrNull(line.accessoriesNote),
      similarImage: line.similarImages[0] || null,
      similarImages: line.similarImages,
      packagingImage: line.packagingImages[0] || null,
      packagingImages: line.packagingImages,
      demandImage: line.demandImages[0] || null,
      demandImages: line.demandImages,
      // 包装方式/要求走 spec 快照口径，塞进 processRequirements.specs 供 toTaskLine 兜底读取。
      specs: {
        packagingMethod: strOrNull(line.packagingMethod),
        packagingNote: strOrNull(line.packagingNote),
        packagingImage: line.packagingImages[0] || null,
        packagingImages: line.packagingImages,
      },
    },
  };
}

/** 项目产品附件按差异同步：已有 id 保留，缺失 id 删除，新文件落库。 */
export async function syncProjectProductAttachments(
  projectProductId: string,
  existing: RequirementAttachmentLine[],
  next: RequirementAttachmentLine[],
): Promise<void> {
  const nextIds = new Set(next.map((file) => file.id).filter((id): id is string => !!id));
  const removed = existing.filter((file) => file.id && !nextIds.has(file.id));
  const added = next.filter((file) => !file.id);
  for (const file of removed) {
    try {
      await deleteFetcher(`/api/project-products/${projectProductId}/attachments/${file.id}`, {});
    } catch {
      // 删除失败不影响主流程
    }
  }
  for (const file of added) {
    try {
      await postFetcher(`/api/project-products/${projectProductId}/attachments`, {
        fileType: file.fileType || "other",
        name: file.name,
        url: file.url,
        ...(file.version ? { version: file.version } : {}),
        ...(file.remark ? { remark: file.remark } : {}),
      });
    } catch {
      // 忽略
    }
  }
}

/** 侧弹单行保存：只更新当前项目产品，不触发任务表单的整表软删；附件按差异同步。 */
export async function saveProjectProductRequirement(
  pp: ProjectProductLinkRecord,
  line: ProductRequirementLine,
): Promise<ProjectProductLinkRecord> {
  const updated = (await updateProjectProduct(
    pp.id,
    projectProductUpdatePayload(line),
  )) as ProjectProductLinkRecord;

  await syncProjectProductAttachments(pp.id, pp.attachments ?? [], line.attachments ?? []);
  return updated;
}
