import useSWR from "swr";
import { getFetcher, patchFetcher, postFetcher } from "@/api/global-fetcher";
import type { MemberUser } from "@/api/auth/use-users";

export type CustomerSettings = {
  global: {
    recycleDays: number;
    warningDays: number;
    autoRecycleEnabled: boolean;
    protectDeal: boolean;
    protectSample: boolean;
    protectOrder: boolean;
    privateLimit: number | null;
  };
  members: Array<{ userId: string; privateLimit: number | null }>;
  users: Pick<MemberUser, "id" | "name" | "email" | "department">[];
};

export type CustomerSettingPatch = {
  recycleDays?: number | null;
  warningDays?: number | null;
  autoRecycleEnabled?: boolean;
  protectDeal?: boolean;
  protectSample?: boolean;
  protectOrder?: boolean;
  privateLimit?: number | null;
};

export function useCustomerSettings() {
  return useSWR<CustomerSettings>("/api/customers/settings", getFetcher);
}

export function useCustomerJobLogs() {
  return useSWR<Array<{
    id: string; jobType: string; periodKey: string; status: string;
    processedCount: number; failedCount: number; message?: string;
  }>>("/api/customers/jobs", getFetcher);
}

export const customerSettingsOps = {
  updateGlobal: (patch: CustomerSettingPatch) => patchFetcher("/api/customers/settings", patch),
  updateMember: (userId: string, patch: CustomerSettingPatch) =>
    patchFetcher(`/api/customers/settings/${userId}`, patch),
  runWarning: () => postFetcher("/api/customers/warning/run", {}),
  runRecycle: () => postFetcher("/api/customers/recycle/run", {}),
};
