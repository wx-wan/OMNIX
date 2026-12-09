export const SYSTEM_ROLES = ["super_admin", "admin", "member", "viewer"] as const;
export const BUSINESS_ROLES = [
  "business", "operations", "design", "purchase", "engineering", "quality",
] as const;

/**
 * 全系统权限码白名单（客户 / 成员 / 产品 / 项目产品）。
 * 新增权限码必须同步此数组，否则 rbac.service.setRolePermissions 会拒写。
 */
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
  // 产品主档 / 项目产品（2026-11-23 产品模块 V1.0）
  "products.view",
  "products.create",
  "products.edit",
  "products.archive",
  "products.delete",
  "products.image.manage",
  "products.spec.manage",
  "products.process.manage",
  "products.package.manage",
  "products.attachment.manage",
  "products.category.manage",
  "project_products.view",
  "project_products.manage",
  // 报价反馈闭环 / 销售订单（2026-12-06）
  "quotation.view",
  "quotation.create",
  "quotation.edit",
  "quotation.delete",
  "quotation.feedback.create",
  "quotation.feedback.submit",
  "quotation.followup.manage",
  "quotation.reprice.request",
  "quotation.reprice.approve",
  "quotation.special_price.approve",
  "quotation.analytics.view",
  "sales_order.create",
  "sales_order.view",
] as const;

export const VIEWER_PERMISSION_CODES: string[] = [
  "contacts.view", "contacts.pool.view", "contacts.activity.view", "users.view",
  "products.view", "project_products.view",
];

export type DataScope = "own" | "own_public" | "all";
