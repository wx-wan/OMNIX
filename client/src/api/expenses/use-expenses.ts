import useSWR, { mutate as globalMutate } from "swr";
import { getFetcher, patchFetcher, postFetcher } from "@/api/global-fetcher";
import type { UploadedFileResult } from "@/components/shadcn-dashboard/file-upload/file-upload-01";

export type ExpenseRecord = {
  id: string;
  number: string;
  type: string;
  status: string;
  customerId: string | null;
  customerName: string | null;
  projectId: string | null;
  projectNo: string | null;
  sourceTaskId: string | null;
  paymentMethod: string | null;
  transactionNo: string | null;
  payerName: string | null;
  payerBank: string | null;
  payerAccount: string | null;
  currencyCode: string;
  fundAccount: string | null;
  remittanceAmount: number | null;
  receivedAmount: number | null;
  attachments: UploadedFileResult[];
  linkType: string | null;
  linkId: string | null;
  receivedAt: string | null;
  dueDate: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseInput = {
  type?: string;
  status?: string;
  customerId?: string | null;
  projectId?: string | null;
  sourceTaskId?: string | null;
  paymentMethod?: string | null;
  transactionNo?: string | null;
  payerName?: string | null;
  payerBank?: string | null;
  payerAccount?: string | null;
  currencyCode?: string;
  fundAccount?: string | null;
  remittanceAmount?: number | null;
  receivedAmount?: number | null;
  attachments?: UploadedFileResult[] | null;
  linkType?: string | null;
  linkId?: string | null;
  receivedAt?: string | null;
  dueDate?: string | null;
  description?: string | null;
};

const KEY = "/api/expenses";

export const revalidateExpenses = () =>
  globalMutate((key) => typeof key === "string" && key.startsWith(KEY));

export function useExpenses() {
  const { data, error, isLoading, mutate } = useSWR<ExpenseRecord[]>(KEY, getFetcher);
  return { expenses: data ?? [], error, isLoading, mutate };
}

export async function getExpense(id: string) {
  return (await getFetcher(`${KEY}/${id}`)) as ExpenseRecord;
}

export async function createExpense(input: ExpenseInput) {
  const created = (await postFetcher(KEY, input)) as ExpenseRecord;
  await revalidateExpenses();
  return created;
}

export async function updateExpense(id: string, input: ExpenseInput) {
  const updated = (await patchFetcher(`${KEY}/${id}`, input)) as ExpenseRecord;
  await revalidateExpenses();
  return updated;
}

export async function removeExpense(id: string) {
  const response = await fetch(`${KEY}/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Failed to delete expense");
  await revalidateExpenses();
}
