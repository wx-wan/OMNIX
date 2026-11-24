/**
 * 「产品需求梳理」任务表单适配器。
 * 产品主档 V1.0：任务表单只写 project_products，不再写 products 主档。
 * 回溯与归属字段（projectId / sourceTaskId）由服务端从 Task 反查，前端不传。
 */
import { getFetcher, postFetcher } from "@/api/global-fetcher";

export type ProductRequirementLine = {
  id?: string;
  name: string;
  description: string;
  category: string;
  mode: string;
  process: string;
  quantity: string;
  unit: string;
  certification: string;
  packaging: string;
  price: string;
  requirementNo: string;
};

/** 服务端 /tasks/:id/products 返回的一条项目产品行。 */
export type TaskProductLine = {
  id: string;
  productId?: string;
  name: string;
  description?: string;
  category?: string;
  mode?: string;
  process?: string;
  audience?: string;
  unit?: string;
  quantity?: number;
  price?: number;
  requirementNo?: string;
  deliveryDate?: string;
  specVersionId?: string;
  specs?: Record<string, unknown>;
};

export const emptyProductLine = (): ProductRequirementLine => ({
  name: "",
  description: "",
  category: "",
  mode: "",
  process: "",
  quantity: "",
  unit: "",
  certification: "",
  packaging: "",
  price: "",
  requirementNo: "",
});

const specsOf = (row: TaskProductLine): Record<string, string> =>
  (row.specs ?? {}) as Record<string, string>;

export function toProductLine(row: TaskProductLine): ProductRequirementLine {
  const specs = specsOf(row);
  return {
    id: row.id,
    name: row.name ?? "",
    description: row.description ?? "",
    category: row.category ?? "",
    mode: row.mode ?? "",
    process: row.process ?? "",
    quantity: row.quantity == null ? "" : String(row.quantity),
    unit: row.unit ?? "",
    certification: specs.certification ?? "",
    packaging: specs.packaging ?? "",
    price: row.price == null ? "" : String(row.price),
    requirementNo: row.requirementNo ?? "",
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

const numberOrUndefined = (value: string) =>
  value.trim() === "" ? undefined : Number(value);

export async function submitProductRequirementForm(
  lines: ProductRequirementLine[],
  taskId: string,
): Promise<{ items: TaskProductLine[] }> {
  const items = lines.map((line) => {
    const specs: Record<string, string> = {};
    if (line.certification.trim()) specs.certification = line.certification.trim();
    if (line.packaging.trim()) specs.packaging = line.packaging.trim();
    return {
      ...(line.id ? { id: line.id } : {}),
      name: line.name.trim(),
      description: line.description.trim() || undefined,
      category: line.category.trim() || undefined,
      mode: line.mode.trim() || undefined,
      process: line.process.trim() || undefined,
      unit: line.unit.trim() || undefined,
      quantity: numberOrUndefined(line.quantity),
      price: numberOrUndefined(line.price),
      requirementNo: line.requirementNo.trim() || undefined,
      specs: Object.keys(specs).length ? specs : undefined,
    };
  });
  return (await postFetcher(`/api/tasks/${taskId}/products`, {
    items,
  })) as { items: TaskProductLine[] };
}
