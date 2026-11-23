export const SYSTEM_ROLES = ["super_admin", "admin", "member", "viewer"] as const;
export const BUSINESS_ROLES = [
  "business", "operations", "design", "purchase", "engineering", "quality",
] as const;

/** 客户模块权限码（2026-11-22 统一到 customers 模块，历史码保留兼容既有角色数据）。 */
export const CONTACT_PERMISSION_CODES = [
  "contacts.view",
  "contacts.create",
  "contacts.edit",
  "contacts.archive",
  "contacts.delete",
  "contacts.pool.view",
  "contacts.pool.claim",
  "contacts.pool.release",
  "contacts.transfer",
  "contacts.assign",
  "contacts.activity.view",
  "contacts.activity.create",
  "contacts.card.upload",
  "contacts.card.replace",
  "contacts.config.manage",
  "contacts.limit.manage",
  "contacts.history.view",
  // 成员管理（users 模块）
  "users.view",
  "users.create",
  "users.edit",
  "users.role",
  "users.archive",
  "users.restore",
  "users.audit",
] as const;

export const VIEWER_PERMISSION_CODES: string[] = [
  "contacts.view", "contacts.pool.view", "contacts.activity.view", "users.view",
];

export type DataScope = "own" | "own_public" | "all";
