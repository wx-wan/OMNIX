import useSWR from "swr";
import { getFetcher, patchFetcher, postFetcher } from "@/api/global-fetcher";
import type { BusinessCardFile } from "@/components/contacts/contact-business-card";

export type CustomerContact = {
  id: string;
  customerId: string;
  name: string;
  nickname: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  jobRank: string | null;
  position: string | null;
  birthday: string | null;
  gender: string | null;
  socialAccounts: Array<{ platform: string; account: string }> | null;
  phoneNumbers: Array<{ areaCode: string; number: string }> | null;
  avatarUrl: string | null;
  businessCardFront: BusinessCardFile | null;
  businessCardBack: BusinessCardFile | null;
  businessCardFiles: BusinessCardFile[] | null;
  contactNotes: string | null;
  isPrimary: boolean;
};

export type Customer = {
  id: string;
  customerNo: string;
  seq: number;
  name: string;
  customerType: string | null;
  source: string | null;
  tags: string[];
  level: string | null;
  stage: string | null;
  industry: string | null;
  country: string | null;
  province: string | null;
  city: string | null;
  address: string | null;
  website: string | null;
  phone: string | null;
  fax: string | null;
  email: string | null;
  ownerId: string | null;
  pool: "public" | "private";
  enteredPrivateAt: string | null;
  lastEffectiveFollowupAt: string | null;
  nextRecycleAt: string | null;
  lastRecycledAt: string | null;
  ownerVersion: number;
  remark: string | null;
  logoUrl: string | null;
  aiGenerated: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { contacts: number; deals: number };
  contacts?: CustomerContact[];
  deals?: Array<{ id: string; title?: string; stageId?: string | null; amount?: unknown }>;
};

export type CustomerPage = { items: Customer[]; total: number; page: number; pageSize: number };

export function useCustomerList(
  query: string,
  page = 1,
  pageSize = 13,
  pool?: "public" | "private",
  filters?: { stage?: string; ownerId?: string; industry?: string },
) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (query) params.set("q", query);
  if (pool) params.set("pool", pool);
  if (filters?.stage) params.set("stage", filters.stage);
  if (filters?.ownerId) params.set("ownerId", filters.ownerId);
  if (filters?.industry) params.set("industry", filters.industry);
  return useSWR<CustomerPage>(`/api/customers?${params.toString()}`, getFetcher, { keepPreviousData: true });
}

export function useCustomer(id: string | null) {
  return useSWR<Customer>(id ? `/api/customers/${id}` : null, getFetcher);
}

export const customerOps = {
  create: (data: Record<string, unknown>) => postFetcher("/api/customers", data),
  update: (id: string, data: Record<string, unknown>) => patchFetcher(`/api/customers/${id}`, data),
  remove: (id: string) => fetch(`/api/customers/${id}`, { method: "DELETE" }),
  setPool: (id: string, pool: "public" | "private") => patchFetcher(`/api/customers/${id}/pool`, { pool }),
  addContact: (id: string, data: Record<string, unknown>) => postFetcher(`/api/customers/${id}/contacts`, data),
  removeContact: (id: string, contactId: string) => fetch(`/api/customers/${id}/contacts/${contactId}`, { method: "DELETE" }),
};
