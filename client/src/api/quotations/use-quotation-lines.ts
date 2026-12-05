import useSWR from "swr";
import { getFetcher, putFetcher } from "@/api/global-fetcher";

export type QuotationLineRecord = {
  id: string;
  quotationId: string;
  projectProductId: string | null;
  position: number;
  componentNo: string | null;
  name: string;
  mode: string;
  material: string | null;
  color: string | null;
  hardness: string | null;
  shore: string | null;
  weight: number | null;
  process: Record<string, unknown> | null;
  unitQuantity: number;
  unitCost: number | null;
  unitPrice: number | null;
  calc: Record<string, unknown> | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QuotationLineInput = {
  projectProductId?: string | null;
  position?: number;
  componentNo?: string | null;
  name: string;
  mode?: string;
  material?: string | null;
  color?: string | null;
  hardness?: string | null;
  shore?: string | null;
  weight?: number | null;
  process?: Record<string, unknown> | null;
  unitQuantity?: number;
  unitCost?: number | null;
  unitPrice?: number | null;
  calc?: Record<string, unknown> | null;
  note?: string | null;
};

const key = (quotationId: string) => `/api/quotations/${quotationId}/lines`;

export function useQuotationLines(quotationId?: string | null) {
  return useSWR<QuotationLineRecord[]>(quotationId ? key(quotationId) : null, getFetcher);
}

export async function replaceQuotationLines(quotationId: string, lines: QuotationLineInput[]) {
  const result = await putFetcher(key(quotationId), { lines });
  return result as QuotationLineRecord[];
}
