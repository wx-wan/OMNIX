"use client";

import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Building2, Hand, UserRound, Users } from "lucide-react";

import { useUsers, type MemberUser } from "@/api/auth/use-users";
import type { Customer } from "@/api/customers/use-customers";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

export const PAGE_SIZE = 13;

/** 客户状态只取 stage：成交 / 跟进中 / 潜在客户属于状态，不能回退到客户类型。 */
export const customerStage = (row: Customer) => row.stage || "—";

/** 状态徽标语义色：列表与详情共用同一套，避免第二套状态色。 */
export const customerStageVariant = (value: string): "default" | "secondary" | "outline" | "destructive" => {
  const lower = value.toLowerCase();
  if (/成交|won|signed/.test(lower)) return "default";
  if (/跟进|follow|progress/.test(lower)) return "secondary";
  if (/流失|lost|churn/.test(lower)) return "destructive";
  return "outline";
};

export type CustomerView = "all" | "public" | "mine";

export const NAV: Array<{ value: CustomerView; label: string; icon: typeof Users }> = [
  { value: "all", label: "All customers", icon: Building2 },
  { value: "mine", label: "My customers (private)", icon: UserRound },
  { value: "public", label: "Public customers", icon: Hand },
];

/** 列表行与详情共用的公司头像；无图时回退首字母。 */
export function CompanyAvatar({ name, src, className = "size-10" }: { name?: string; src?: string; className?: string }) {
  return (
    <Avatar className={className}>
      {src ? <AvatarImage src={src} alt={name ?? ""} /> : null}
      <AvatarFallback>{(name || "?").slice(0, 1).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

/** 客户标签的共享 badge，保持线上 secondary 变体。 */
export function CustomerTagBadge({ children }: { children: ReactNode }) {
  return <Badge variant="secondary">{children}</Badge>;
}

/** 负责人解析收敛到一个 hook，列表与详情不再各建一份 userMap。 */
export function useCustomerOwners() {
  const { t } = useTranslation();
  const { users } = useUsers();
  const userMap = useMemo(() => new Map(users.map((user) => [user.id, user])), [users]);
  const owner = (id?: string | null): MemberUser | undefined => (id ? userMap.get(id) : undefined);
  const ownerName = (id?: string | null) => owner(id)?.name ?? id ?? t("Unassigned");
  return { owner, ownerName };
}
