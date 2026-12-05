import useSWR, { mutate as globalMutate } from "swr";
import {
  deleteFetcher,
  getFetcher,
  patchFetcher,
  postFetcher,
  putFetcher,
} from "@/api/global-fetcher";

/* ── 类型 ─────────────────────────────────────────────────────────────── */

export type ProductImageRecord = {
  id: string;
  productId: string;
  url: string;
  fileName?: string | null;
  mime?: string | null;
  size?: number | null;
  kind?: string | null;
  isPrimary: boolean;
  position: number;
  description?: string | null;
  uploadedById?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductSpecVersionRecord = {
  id: string;
  productId: string;
  versionNo: string;
  label?: string | null;
  status: string;
  isCurrent: boolean;
  payload: Record<string, unknown>;
  changeNote?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductProcessConfigRecord = {
  id: string;
  productId: string;
  specVersionId?: string | null;
  processKey: string;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type ProductPackageRecord = {
  id: string;
  productId: string;
  specVersionId?: string | null;
  packagingMethod?: string | null;
  packageLength?: number | null;
  packageWidth?: number | null;
  packageHeight?: number | null;
  packageWeight?: number | null;
  cartonQuantity?: number | null;
  cartonLength?: number | null;
  cartonWidth?: number | null;
  cartonHeight?: number | null;
  cartonGrossWeight?: number | null;
  cbm?: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductAttachmentRecord = {
  id: string;
  productId: string;
  fileType: string;
  name: string;
  url: string;
  version?: string | null;
  remark?: string | null;
  uploadedById?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectProductLinkRecord = {
  id: string;
  projectId: string;
  productId?: string | null;
  customerProductName?: string | null;
  customerProductNo?: string | null;
  categoryId?: string | null;
  demandImage?: string | null;
  specVersionId?: string | null;
  processRequirements?: Record<string, unknown> | null;
  demandQuantity?: number | null;
  targetPrice?: number | null;
  deliveryDate?: string | null;
  customRequirements?: string | null;
  status: string;
  sourceTaskId?: string | null;
  sourceIssueId?: string | null;
  attachments?: {
    id: string; fileType: string; name: string; url: string;
    version?: string | null; remark?: string | null; createdAt: string;
  }[];
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  targetPriceNumber?: number | null;
  project?: { id: string; name: string; no?: string; status?: string; stage?: string } | null;
  product?: {
    id: string; productNo?: string | null; name?: string | null; namePending?: boolean;
    activeStatus?: string; image?: string | null; customMode?: string | null;
    processes?: string[]; audience?: string | null; categoryId?: string | null;
  } | null;
  specVersion?: { id: string; versionNo: string; isCurrent: boolean } | null;
  specs?: { id: string; payload: Record<string, unknown>; note?: string | null; createdAt: string }[];
  processes?: { id: string; processKey: string; config: Record<string, unknown> }[];
};

export type ProductMasterRecord = {
  id: string;
  productNo?: string | null;
  name?: string | null;
  namePending: boolean;
  nameEn?: string | null;
  modelNo?: string | null;
  categoryId?: string | null;
  customMode?: string | null;
  productSource?: string | null;
  processes: string[];
  audience?: string | null;
  tags: string[];
  description?: string | null;
  activeStatus: string;
  ownerId?: string | null;
  referenceMoq?: number | null;
  referenceLeadTimeDays?: number | null;
  image?: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  /** 旧列：仅只读展示 / 历史追溯，不再驱动新业务语义。 */
  mode?: string | null;
  status?: string | null;
  sourceType?: string | null;
  revision?: string | null;
  projectId?: string | null;
  sourceTaskId?: string | null;
  requirementNo?: string | null;
  quantity?: number | null;
  price?: number | null;
  unit?: string | null;
  specs?: Record<string, unknown> | null;
  primaryImage?: ProductImageRecord | null;
  category?: { id: string; name: string; active: boolean } | null;
  projectCount?: number;
};

export type ProductDevelopmentInfoRecord = {
  id: string;
  productId: string;
  developmentTarget?: string | null;
  colorNo?: string | null;
  weight?: string | null;
  sampleQuantity?: number | null;
  functionalRequirement?: string | null;
  acceptanceCriteria?: string | null;
  packagingLength?: number | null;
  packagingWidth?: number | null;
  packagingHeight?: number | null;
  packagingRequirement?: string | null;
  remark?: string | null;
  attachments?: { kind?: string; name?: string; url: string }[] | null;
  sourceDesignOrderId?: string | null;
  sourceProjectProductId?: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type ProductMasterDetail = ProductMasterRecord & {
  images: ProductImageRecord[];
  specVersions: ProductSpecVersionRecord[];
  currentSpecVersion: ProductSpecVersionRecord | null;
  processConfigs: ProductProcessConfigRecord[];
  package: ProductPackageRecord | null;
  attachments: ProductAttachmentRecord[];
  developmentInfo?: ProductDevelopmentInfoRecord | null;
  artifacts: { id: string; kind: string; stageKey?: string | null; revision: string; createdAt: string }[];
  projectProducts: ProjectProductLinkRecord[];
  projectCount: number;
  categoryRef?: { id: string; name: string; active: boolean } | null;
};

export type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  position: number;
  active: boolean;
  productCount: number;
  path: string;
};

export type CategoryNode = {
  id: string;
  name: string;
  parentId: string | null;
  position: number;
  active: boolean;
  productCount: number;
  specTemplate: unknown;
  children: CategoryNode[];
};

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

export type ProjectProductFilters = {
  projectId?: string;
  productId?: string;
  sourceTaskId?: string;
  categoryId?: string;
  status?: string;
  includeRemoved?: boolean;
};

/* ── keys ─────────────────────────────────────────────────────────────── */

const MASTER_KEY = "/api/products/master";
export const masterDetailKey = (id: string) => `/api/products/${id}/master`;
const PROJECT_PRODUCTS_KEY = "/api/project-products";

export const productMasterListKey = (filters: ProductMasterFilters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value == null || value === "" || value === false) return;
    if (Array.isArray(value)) {
      if (value.length) params.set(key, value.join(","));
    } else {
      params.set(key, String(value));
    }
  });
  const query = params.toString();
  return query ? `${MASTER_KEY}?${query}` : MASTER_KEY;
};

export const projectProductsKey = (filters: ProjectProductFilters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value != null && value !== "" && value !== false) params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `${PROJECT_PRODUCTS_KEY}?${query}` : PROJECT_PRODUCTS_KEY;
};

/* ── hooks ────────────────────────────────────────────────────────────── */

export function useProductMasters(filters: ProductMasterFilters = {}) {
  return useSWR<ProductMasterRecord[]>(productMasterListKey(filters), getFetcher);
}

export function useProductMaster(id?: string | null) {
  return useSWR<ProductMasterDetail>(id ? masterDetailKey(id) : null, getFetcher);
}

export function useCategoryOptions() {
  return useSWR<CategoryOption[]>("/api/product-categories/options", getFetcher);
}

export function useCategoryTree() {
  return useSWR<CategoryNode[]>("/api/product-categories", getFetcher);
}

export function useProductLinks(productId?: string | null) {
  return useSWR<ProjectProductLinkRecord[]>(
    productId ? `/api/products/${productId}/projects` : null,
    getFetcher,
  );
}

export function useProjectProducts(filters: ProjectProductFilters = {}) {
  return useSWR<ProjectProductLinkRecord[]>(projectProductsKey(filters), getFetcher);
}

/** 任意产品写入后刷新所有产品主档 / 项目产品缓存。 */
export async function revalidateProductMaster() {
  await globalMutate(
    (key) =>
      typeof key === "string" &&
      (key.startsWith("/api/products") || key.startsWith("/api/project-products")),
  );
}

/* ── 主档 ─────────────────────────────────────────────────────────────── */

export const loadProductMaster = (id: string) =>
  getFetcher(masterDetailKey(id)) as Promise<ProductMasterDetail>;

export const createProductMaster = (payload: Record<string, unknown>) =>
  postFetcher(MASTER_KEY, payload) as Promise<ProductMasterDetail>;

export const updateProductMaster = (id: string, payload: Record<string, unknown>) =>
  patchFetcher(masterDetailKey(id), payload) as Promise<ProductMasterDetail>;

export const setProductActiveStatus = (id: string, activeStatus: string) =>
  patchFetcher(`/api/products/${id}/active-status`, { activeStatus });

export const copyProductMaster = (id: string, name?: string) =>
  postFetcher(`/api/products/${id}/copy`, name ? { name } : {}) as Promise<ProductMasterDetail>;

export const archiveProduct = (id: string, archived: boolean) =>
  patchFetcher(`/api/products/${id}/archive`, { archived });

/* ── 图片 ─────────────────────────────────────────────────────────────── */

export const bulkAddImages = (id: string, images: Record<string, unknown>[]) =>
  postFetcher(`/api/products/${id}/images/bulk`, { images });

export const updateProductImage = (id: string, imageId: string, payload: Record<string, unknown>) =>
  patchFetcher(`/api/products/${id}/images/${imageId}`, payload);

export const deleteProductImage = (id: string, imageId: string) =>
  deleteFetcher(`/api/products/${id}/images/${imageId}`, {});

export const setPrimaryProductImage = (id: string, imageId: string) =>
  postFetcher(`/api/products/${id}/images/${imageId}/primary`, {});

export const reorderProductImages = (id: string, ids: string[]) =>
  putFetcher(`/api/products/${id}/images/reorder`, { ids });

/* ── 规格版本 ─────────────────────────────────────────────────────────── */

export const createSpecVersion = (id: string, payload: Record<string, unknown>) =>
  postFetcher(`/api/products/${id}/spec-versions`, payload);

export const setCurrentSpecVersion = (id: string, versionId: string) =>
  patchFetcher(`/api/products/${id}/spec-versions/${versionId}/current`, {});

export const diffSpecVersions = (id: string, from: string, to: string) =>
  getFetcher(`/api/products/${id}/spec-versions/diff?from=${from}&to=${to}`);

/* ── 工艺 / 包装 / 附件 ───────────────────────────────────────────────── */

export const upsertProcessConfigs = (id: string, payload: Record<string, unknown>) =>
  putFetcher(`/api/products/${id}/process-configs`, payload);

export const upsertPackage = (id: string, payload: Record<string, unknown>) =>
  putFetcher(`/api/products/${id}/package`, payload);

export const addProductAttachment = (id: string, payload: Record<string, unknown>) =>
  postFetcher(`/api/products/${id}/attachments`, payload);

export const deleteProductAttachment = (id: string, attachmentId: string) =>
  deleteFetcher(`/api/products/${id}/attachments/${attachmentId}`, {});

/* ── 项目产品 ─────────────────────────────────────────────────────────── */

export const createProjectProduct = (payload: Record<string, unknown>) =>
  postFetcher(PROJECT_PRODUCTS_KEY, payload);

export const updateProjectProduct = (id: string, payload: Record<string, unknown>) =>
  patchFetcher(`${PROJECT_PRODUCTS_KEY}/${id}`, payload);

export const removeProjectProduct = (id: string) =>
  deleteFetcher(`${PROJECT_PRODUCTS_KEY}/${id}`, {});

export const promoteProjectProduct = (id: string, payload: Record<string, unknown>) =>
  postFetcher(`${PROJECT_PRODUCTS_KEY}/${id}/promote`, payload);
