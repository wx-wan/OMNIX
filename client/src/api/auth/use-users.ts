import useSWR from "swr";
import {
  getFetcher,
  patchFetcher,
  postFetcher,
} from "@/api/global-fetcher";

/** 成员 = 独立 User 表的账号（2026-11-22 重构，后端 /api/users）。 */
export type MemberUser = {
  id: string;
  email: string;
  name: string;
  role: string; // super_admin | admin | user | viewer
  avatarUrl: string;
  department: string | null;
  position: string | null;
  presence: string;
  isSystem: boolean;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AuditLog = {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string | null;
  targetName: string | null;
  detail: unknown;
  createdAt: string;
};

export const ROLE_KEYS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  user: "Member",
  viewer: "Viewer",
};

export const ASSIGNABLE_ROLES = ["admin", "user", "viewer"] as const;

export function roleLabel(role: string) {
  return ROLE_KEYS[role] ?? "Member";
}

/** 兼容只读端点（工作区成员选择器等仍用 /api/auth/users）。 */
export function useActiveUsers() {
  const { data, error, isLoading, mutate } = useSWR<MemberUser[]>(
    "/api/auth/users",
    getFetcher,
  );
  return { users: data ?? [], error, isLoading, mutate };
}

/** 成员管理主 hook：完整 CRUD + 归档恢复 + 审计日志。 */
export function useUsers(options?: { includeArchived?: boolean; q?: string }) {
  const params = new URLSearchParams();
  if (options?.includeArchived) params.set("includeArchived", "true");
  if (options?.q) params.set("q", options.q);
  const key = `/api/users${params.toString() ? `?${params}` : ""}`;
  const { data, error, isLoading, mutate } = useSWR<MemberUser[]>(key, getFetcher);

  const create = async (payload: {
    email: string; name: string; password?: string;
    role?: string; department?: string; position?: string;
  }) => {
    const row = await postFetcher("/api/users", payload) as MemberUser;
    await mutate();
    return row;
  };

  const update = async (id: string, payload: Partial<{
    name: string; email: string; department: string; position: string;
    avatarUrl: string; password: string;
  }>) => {
    const row = await patchFetcher(`/api/users/${id}`, payload) as MemberUser;
    await mutate();
    return row;
  };

  const updateRole = async (id: string, role: string) => {
    const row = await patchFetcher(`/api/users/${id}/role`, { role }) as MemberUser;
    await mutate();
    return row;
  };

  const archive = async (id: string) => {
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: "归档失败" }));
      throw new Error(body.message ?? "归档失败");
    }
    const row = await res.json() as MemberUser;
    await mutate();
    return row;
  };

  const restore = async (id: string) => {
    const row = await postFetcher(`/api/users/${id}/restore`, {}) as MemberUser;
    await mutate();
    return row;
  };

  return {
    users: data ?? [],
    error,
    isLoading,
    mutate,
    create,
    update,
    updateRole,
    archive,
    restore,
  };
}

export function useAuditLogs(targetId?: string) {
  const key = `/api/users/audit-logs${targetId ? `?targetId=${targetId}` : ""}`;
  const { data, error, isLoading, mutate } = useSWR<AuditLog[]>(key, getFetcher);
  return { logs: data ?? [], error, isLoading, mutate };
}
