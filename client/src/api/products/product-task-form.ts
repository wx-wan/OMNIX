/**
 * 「产品需求梳理」任务表单适配器（V2）。
 * 只写 project_products + project_product_specs + project_product_attachments；
 * 需求名称/品类/工艺方向/数量/目标价/交期在需求阶段确认，主档字段不双写。
 */
import { getFetcher, postFetcher } from "@/api/global-fetcher";

export type RequirementAttachmentLine = {
  id?: string;
  fileType: string;
  name: string;
  url: string;
  version?: string;
  remark?: string;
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
  hardness: string;
  qualityRequirement: string;
  length: string;
  width: string;
  height: string;
  thickness: string;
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
  deliveryDate: string;
  demandImage?: string;
  demandImages: string[];
  similarImage?: string;
  similarImages: string[];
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
  hardness?: string;
  qualityRequirement?: string;
  length?: string;
  width?: string;
  height?: string;
  thickness?: string;
  logoImage?: string;
  logoImages?: string[];
  logoNote?: string;
  accessoriesNote?: string;
  audience?: string;
  unit?: string;
  quantity?: number;
  price?: number;
  requirementNo?: string;
  deliveryDate?: string;
  demandImage?: string;
  demandImages?: string[];
  similarImage?: string;
  similarImages?: string[];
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
  hardness: "",
  qualityRequirement: "",
  length: "",
  width: "",
  height: "",
  thickness: "",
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
  deliveryDate: "",
  demandImage: "",
  demandImages: [],
  similarImage: "",
  similarImages: [],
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
    hardness: row.hardness ?? "",
    qualityRequirement: row.qualityRequirement ?? snapStr("qualityRequirement"),
    length: row.length ?? "",
    width: row.width ?? "",
    height: row.height ?? "",
    thickness: row.thickness ?? "",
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
    deliveryDate: row.deliveryDate?.slice(0, 10) ?? "",
    demandImage: row.demandImage ?? snapStr("demandImage"),
    demandImages: images(row.demandImages, "demandImages", row.demandImage ?? snapStr("demandImage")),
    similarImage: row.similarImage ?? snapStr("similarImage"),
    similarImages: images(row.similarImages, "similarImages", row.similarImage ?? snapStr("similarImage")),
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
      hardness: line.hardness || undefined,
      qualityRequirement: line.qualityRequirement || undefined,
      size: {
        length: line.length || undefined,
        width: line.width || undefined,
        height: line.height || undefined,
        thickness: line.thickness || undefined,
      },
      logoImage: line.logoImages[0] || line.logoImage || undefined,
      logoImages: line.logoImages.length ? line.logoImages : undefined,
      logoNote: line.logoNote || undefined,
      accessoriesNote: line.accessoriesNote || undefined,
      similarImage: line.similarImages[0] || line.similarImage || undefined,
      similarImages: line.similarImages.length ? line.similarImages : undefined,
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
