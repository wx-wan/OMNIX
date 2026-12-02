import useSWR, { mutate as globalMutate } from "swr";
import { getFetcher, patchFetcher, postFetcher } from "@/api/global-fetcher";
import type { QuotationCalculation } from "./calculation";

export type QuotationRecord = {
  id: string;
  number: string;
  customerId: string | null;
  customerName: string | null;
  projectId: string | null;
  projectNo: string | null;
  shippingAddress: string | null;
  validUntil: string | null;
  paymentTerms: string | null;
  tradeTerms: string | null;
  deliveryDate: string | null;
  calculation: (QuotationCalculation & Record<string, unknown>) | null;
  templateId: string | null;
  documentJson: Record<string, unknown> | null;
  amount: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QuotationInput = {
  customerId?: string | null;
  projectId?: string | null;
  calculation?: Record<string, unknown>;
  templateId?: string | null;
  documentJson?: Record<string, unknown> | null;
  amount?: number;
  notes?: string;
  tradeTerms?: string;
  paymentTerms?: string;
  shippingAddress?: string;
  validUntil?: string;
  deliveryDate?: string;
};

const KEY = "/api/quotations";

export const revalidateQuotations = () =>
  globalMutate((key) => typeof key === "string" && key.startsWith(KEY));

export function useQuotations() {
  const { data, error, isLoading, mutate } = useSWR<QuotationRecord[]>(KEY, getFetcher);
  return { quotations: data ?? [], error, isLoading, mutate };
}

export async function getQuotation(id: string) {
  return (await getFetcher(`${KEY}/${id}`)) as QuotationRecord;
}

export async function createQuotation(input: QuotationInput) {
  const created = (await postFetcher(KEY, input)) as QuotationRecord;
  await revalidateQuotations();
  return created;
}

export async function updateQuotation(id: string, input: QuotationInput) {
  const updated = (await patchFetcher(`${KEY}/${id}`, input)) as QuotationRecord;
  await revalidateQuotations();
  return updated;
}

export async function removeQuotation(id: string) {
  const response = await fetch(`${KEY}/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Failed to delete quotation");
  await revalidateQuotations();
}
