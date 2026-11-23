import useSWR from "swr";
import { getFetcher, patchFetcher, postFetcher } from "@/api/global-fetcher";

export type RbacRole = {
  id: string;
  code: string;
  name: string;
  nameZh: string | null;
  type: "system" | "business";
  description: string | null;
  builtIn: boolean;
  active: boolean;
  dataScope: "own" | "own_public" | "all";
  members?: number;
  permissions?: number;
};

export type RbacPermission = {
  id: string;
  code: string;
  name: string;
  nameZh: string | null;
  module: string;
  resource: string;
  action: string;
  description: string | null;
  active: boolean;
  granted?: boolean;
};

export type MyAccess = {
  userId: string;
  systemRole: string;
  businessRoles: string[];
  permissionCodes: string[];
  dataScope: "own" | "own_public" | "all";
};

export function useMyAccess() {
  return useSWR<MyAccess>("/api/rbac/me", getFetcher);
}

export function useRbacRoles() {
  return useSWR<RbacRole[]>("/api/rbac/roles", getFetcher);
}

export function useRbacPermissions() {
  return useSWR<RbacPermission[]>("/api/rbac/permissions", getFetcher);
}

export function useRbacRole(id: string | null) {
  return useSWR<{
    role: RbacRole;
    permissions: RbacPermission[];
    members: Array<{ id: string; name: string; email: string | null; role: string | null; position: string | null }>;
    changes: Array<{ id: string; action: string; payload: unknown; operatorId: string | null; createdAt: string }>;
  }>(id ? `/api/rbac/roles/${id}` : null, getFetcher);
}

export function useMemberRoles(userId: string | null) {
  return useSWR<string[]>(userId ? `/api/rbac/members/${userId}/roles` : null, getFetcher);
}

export function useAllMemberRoles() {
  return useSWR<Record<string, string[]>>("/api/rbac/member-roles", getFetcher);
}

export const rbacOps = {
  createRole: (data: { code: string; name: string; nameZh?: string; description?: string; dataScope?: string }) =>
    postFetcher("/api/rbac/roles", data),
  updateRole: (id: string, data: Partial<Pick<RbacRole, "name" | "nameZh" | "description" | "dataScope" | "active">>) =>
    patchFetcher(`/api/rbac/roles/${id}`, data),
  setRolePermissions: (id: string, codes: string[]) =>
    patchFetcher(`/api/rbac/roles/${id}/permissions`, { codes }),
  setMemberRoles: (userId: string, roleIds: string[]) =>
    patchFetcher(`/api/rbac/members/${userId}/roles`, { roleIds }),
};

export const hasPermission = (access: MyAccess | undefined, code: string) =>
  Boolean(access?.permissionCodes.includes(code));

export const canManageRbac = (access: MyAccess | undefined) =>
  access?.systemRole === "admin" || access?.systemRole === "super_admin";
