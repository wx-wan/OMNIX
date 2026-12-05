import useSWR, { mutate as globalMutate } from "swr";
import { getFetcher, patchFetcher, postFetcher } from "@/api/global-fetcher";

export type SampleStageProduct = {
  id: string;
  projectId: string;
  productId?: string | null;
  customerProductName?: string | null;
  customerProductNo?: string | null;
  demandImage?: string | null;
  specVersionId?: string | null;
  product?: {
    id: string;
    name?: string | null;
    productNo?: string | null;
    categoryId?: string | null;
    processes?: string[];
  } | null;
};

export type SampleRequestRecord = {
  id: string;
  number: string | null;
  projectId: string;
  projectProductId: string;
  projectProduct: SampleStageProduct | null;
  sourceTaskId: string | null;
  source: string;
  sampleType: string | null;
  quantity: number | null;
  requiredCompletion: string | null;
  details: Record<string, unknown> | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type DesignOrderRecord = {
  id: string;
  number: string | null;
  projectId: string | null;
  projectProductId: string | null;
  projectProduct: SampleStageProduct | null;
  sourceTaskId: string | null;
  productName: string | null;
  workType: string;
  developmentTarget?: string | null;
  taskCategory: string | null;
  deliverables: string | null;
  details: Record<string, unknown> | null;
  dueDate: string | null;
  status: string;
  sampleFeeStatus?: string;
  sampleFeeExpenseId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SampleOrderRecord = {
  id: string;
  number: string | null;
  projectId: string | null;
  projectProductId: string | null;
  projectProduct: SampleStageProduct | null;
  sampleRequestId: string | null;
  designOrderId: string | null;
  sourceTaskId: string | null;
  mode: string;
  sampleType: string;
  quantity: number;
  requiredCompletion: string | null;
  trackingNo: string | null;
  recipient: string | null;
  details: Record<string, unknown> | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type DesignConfirmationRecord = {
  id: string;
  number: string | null;
  projectId: string | null;
  projectProductId: string | null;
  projectProduct: SampleStageProduct | null;
  sourceTaskId: string | null;
  designOrderId: string | null;
  designOrderSnapshot: Record<string, unknown> | null;
  contentConfirmed: boolean;
  designFiles: { name: string; url: string }[];
  designDrafts: { name: string; url: string; uploadedAt?: string }[];
  dueDate: string | null;
  actualCompletedAt: string | null;
  cycleDays: number | null;
  businessConfirmResult: string | null;
  businessConfirmRemark: string | null;
  businessConfirmedBy: string | null;
  businessConfirmedAt: string | null;
  status: string;
  delayReason: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SampleStageFilters = {
  projectId?: string;
  sourceTaskId?: string;
  projectProductId?: string;
  mode?: string;
};

export type SampleRequestInput = {
  projectId?: string | null;
  projectProductId: string;
  sourceTaskId?: string | null;
  source?: string;
  sampleType?: string | null;
  quantity?: number | null;
  requiredCompletion?: string | null;
  details?: Record<string, unknown> | null;
  status?: string;
};

export type DesignOrderInput = {
  projectId?: string | null;
  projectProductId: string;
  sourceTaskId?: string | null;
  productName?: string | null;
  workType?: string;
  developmentTarget?: string | null;
  taskCategory?: string | null;
  deliverables?: string | null;
  dueDate?: string | null;
  details?: Record<string, unknown> | null;
  status?: string;
};

export type SampleOrderInput = {
  projectId?: string | null;
  projectProductId: string;
  sourceTaskId?: string | null;
  mode?: string;
  sampleType?: string;
  quantity?: number;
  requiredCompletion?: string | null;
  trackingNo?: string | null;
  recipient?: string | null;
  details?: Record<string, unknown> | null;
  status?: string;
};

export type DesignConfirmationInput = {
  projectId?: string | null;
  projectProductId?: string | null;
  sourceTaskId?: string | null;
  designOrderId?: string | null;
  contentConfirmed?: boolean;
  designFiles?: { name: string; url: string }[];
  designDrafts?: { name: string; url: string; uploadedAt?: string }[];
  businessConfirmResult?: string | null;
  businessConfirmRemark?: string | null;
  delayReason?: string | null;
  remark?: string | null;
};

const KEY = "/api/sample-stage";

const listKey = (resource: string, filters: SampleStageFilters) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const query = params.toString();
  return `${KEY}/${resource}${query ? `?${query}` : ""}`;
};

export const revalidateSampleStage = () =>
  globalMutate((key) => typeof key === "string" && key.startsWith(KEY));

export function useSampleRequests(filters: SampleStageFilters = {}) {
  return useSWR<SampleRequestRecord[]>(listKey("sample-requests", filters), getFetcher);
}

export function useDesignOrders(filters: SampleStageFilters = {}) {
  return useSWR<DesignOrderRecord[]>(listKey("design-orders", filters), getFetcher);
}

export function useSampleOrders(filters: SampleStageFilters = {}) {
  return useSWR<SampleOrderRecord[]>(listKey("sample-orders", filters), getFetcher);
}

export function useDesignConfirmations(filters: SampleStageFilters = {}) {
  return useSWR<DesignConfirmationRecord[]>(
    listKey("design-confirmations", filters),
    getFetcher,
  );
}

export async function createSampleRequest(input: SampleRequestInput) {
  const created = (await postFetcher(`${KEY}/sample-requests`, input)) as SampleRequestRecord;
  await revalidateSampleStage();
  return created;
}

export async function updateSampleRequest(id: string, input: SampleRequestInput) {
  const updated = (await patchFetcher(`${KEY}/sample-requests/${id}`, input)) as SampleRequestRecord;
  await revalidateSampleStage();
  return updated;
}

export async function createDesignOrder(input: DesignOrderInput) {
  const created = (await postFetcher(`${KEY}/design-orders`, input)) as DesignOrderRecord;
  await revalidateSampleStage();
  return created;
}

export async function updateDesignOrder(id: string, input: DesignOrderInput) {
  const updated = (await patchFetcher(`${KEY}/design-orders/${id}`, input)) as DesignOrderRecord;
  await revalidateSampleStage();
  return updated;
}

export async function createSampleOrder(input: SampleOrderInput) {
  const created = (await postFetcher(`${KEY}/sample-orders`, input)) as SampleOrderRecord;
  await revalidateSampleStage();
  return created;
}

export async function updateSampleOrder(id: string, input: SampleOrderInput) {
  const updated = (await patchFetcher(`${KEY}/sample-orders/${id}`, input)) as SampleOrderRecord;
  await revalidateSampleStage();
  return updated;
}

export async function createDesignConfirmation(input: DesignConfirmationInput) {
  const created = (await postFetcher(
    `${KEY}/design-confirmations`,
    input,
  )) as DesignConfirmationRecord;
  await revalidateSampleStage();
  return created;
}

export async function updateDesignConfirmation(id: string, input: DesignConfirmationInput) {
  const updated = (await patchFetcher(
    `${KEY}/design-confirmations/${id}`,
    input,
  )) as DesignConfirmationRecord;
  await revalidateSampleStage();
  return updated;
}
