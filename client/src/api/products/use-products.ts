import useSWR, { mutate as globalMutate } from "swr";
import { getFetcher } from "@/api/global-fetcher";

export type ProductRecord = {
  id: string;
  name?: string | null;
  description?: string | null;
  category?: string | null;
  mode?: string | null;
  process?: string | null;
  audience?: string | null;
  price?: number | null;
  quantity?: number | null;
  unit?: string | null;
  status?: string | null;
  isRequirement?: boolean;
  projectId?: string | null;
  sourceTaskId?: string | null;
  sourceIssueId?: string | null;
  stageKey?: string | null;
  sourceStageKey?: string | null;
  artifactKind?: string | null;
  requirementNo?: string | null;
  specs?: Record<string, unknown> | null;
  archived?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type ProductArtifactRecord = {
  id: string;
  productId: string;
  projectId?: string | null;
  taskId?: string | null;
  stageKey: string;
  kind: string;
  status: string;
  revision: string;
  payload?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type ProductListFilters = {
  projectId?: string;
  sourceTaskId?: string;
  stageKey?: string;
  artifactKind?: string;
  q?: string;
};

const PRODUCTS_KEY = "/api/products";

export const productListKey = (filters: ProductListFilters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const query = params.toString();
  return query ? `${PRODUCTS_KEY}?${query}` : PRODUCTS_KEY;
};

/** 产品库：按项目 / 任务 / 阶段 / 产物类型汇总的只读视图。 */
export function useProducts(filters: ProductListFilters = {}) {
  return useSWR<ProductRecord[]>(productListKey(filters), getFetcher);
}

export function useProduct(id?: string | null) {
  return useSWR<ProductRecord>(id ? `${PRODUCTS_KEY}/${id}` : null, getFetcher);
}

export function useProductArtifacts(id?: string | null) {
  return useSWR<ProductArtifactRecord[]>(
    id ? `${PRODUCTS_KEY}/${id}/artifacts` : null,
    getFetcher,
  );
}

export async function revalidateProducts() {
  await globalMutate(
    (key) => typeof key === "string" && key.startsWith(PRODUCTS_KEY),
  );
}
