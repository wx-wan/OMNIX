import useSWR, { mutate as globalMutate } from "swr";
import { getFetcher, patchFetcher, postFetcher } from "@/api/global-fetcher";

export type QuotationTemplate = {
  id: string;
  name: string;
  docType: string;
  sheetSnapshot: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

const KEY = "/api/quotation-templates";

export const revalidateQuotationTemplates = () =>
  globalMutate((key) => typeof key === "string" && key.startsWith(KEY));

export function useQuotationTemplates() {
  const { data, error, isLoading, mutate } = useSWR<QuotationTemplate[]>(KEY, getFetcher);
  return { templates: data ?? [], error, isLoading, mutate };
}

export async function getQuotationTemplate(id: string) {
  return (await getFetcher(`${KEY}/${id}`)) as QuotationTemplate;
}

export async function createQuotationTemplate(input: {
  name: string;
  sheetSnapshot: Record<string, unknown>;
  docType?: string;
}) {
  const created = (await postFetcher(KEY, input)) as QuotationTemplate;
  await revalidateQuotationTemplates();
  return created;
}

export async function updateQuotationTemplate(
  id: string,
  input: { name?: string; sheetSnapshot?: Record<string, unknown>; docType?: string },
) {
  const updated = (await patchFetcher(`${KEY}/${id}`, input)) as QuotationTemplate;
  await revalidateQuotationTemplates();
  return updated;
}

export async function removeQuotationTemplate(id: string) {
  const response = await fetch(`${KEY}/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Failed to delete template");
  await revalidateQuotationTemplates();
}
