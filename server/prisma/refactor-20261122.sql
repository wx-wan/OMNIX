-- ============================================================================
-- 2026-11-22 全系统重构：删除旧 Contact 单表多态，拆出独立 User 表，
-- 客户体系统一到 Customer / CustomerContact。
--
-- 设计要点：
-- 1. users 沿用原 contacts.id，使 ChatterMessage.authorId / Notification.userId /
--    RbacMemberRole.userId / OAuthToken.userId / 各单据负责人 id 等字符串引用全部免迁移。
-- 2. contact_ownership_history / contact_activities / contact_settings 保留物理表名，
--    语义改由 customers 模块接管（列名 contact_id 现指 Customer.id）。
-- 3. 旧客户数据按用户决策「直接清空」；成员数据完整保留。
-- 4. 执行后需运行 `npx prisma db push --accept-data-loss` 补齐关系/索引/外键。
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. 新建独立成员表
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "users" (
  "id"            TEXT NOT NULL,
  "email"         TEXT NOT NULL,
  "name"          TEXT NOT NULL,
  "password"      TEXT,
  "role"          TEXT NOT NULL DEFAULT 'user',
  "department"    TEXT,
  "position"      TEXT,
  "avatar_url"    TEXT,
  "is_system"     BOOLEAN NOT NULL DEFAULT false,
  "bot_character" TEXT,
  "presence"      TEXT NOT NULL DEFAULT 'offline',
  "last_active_at" TIMESTAMP(3),
  "archived"      BOOLEAN NOT NULL DEFAULT false,
  "archived_at"   TIMESTAMP(3),
  "created_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_role_idx" ON "users"("role");
CREATE INDEX IF NOT EXISTS "users_archived_idx" ON "users"("archived");

-- 成员数据迁移（保留原 ID；机器人/服务号无密码也保留）
INSERT INTO "users" (
  "id", "email", "name", "password", "role", "department", "position",
  "avatar_url", "is_system", "bot_character", "presence", "last_active_at",
  "archived", "created_at", "updated_at"
)
SELECT
  "id", "email", "name", "password", COALESCE("role", 'user'), "department", "position",
  "avatar_url", COALESCE("isSystem", false), "botCharacter", COALESCE("presence", 'offline'),
  "last_active_at", COALESCE("archived", false), "createdAt", "updatedAt"
FROM "contacts"
WHERE "type" = 'user'
ON CONFLICT ("id") DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. 成员操作审计日志表
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id"          TEXT NOT NULL,
  "actor_id"    TEXT,
  "actor_name"  TEXT NOT NULL,
  "action"      TEXT NOT NULL,
  "target_type" TEXT NOT NULL,
  "target_id"   TEXT,
  "target_name" TEXT,
  "detail"      JSONB,
  "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "audit_logs_actor_id_created_at_idx" ON "audit_logs"("actor_id", "created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_target_type_target_id_idx" ON "audit_logs"("target_type", "target_id");
CREATE INDEX IF NOT EXISTS "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- ---------------------------------------------------------------------------
-- 3. 解除所有指向 contacts 的外键约束
--    （表删除后由 prisma db push 按新 schema 重建为指向 users / customers）
-- ---------------------------------------------------------------------------
ALTER TABLE "deals"               DROP CONSTRAINT IF EXISTS "deals_contact_id_fkey";
ALTER TABLE "quotations"          DROP CONSTRAINT IF EXISTS "quotations_contact_id_fkey";
ALTER TABLE "design_orders"       DROP CONSTRAINT IF EXISTS "design_orders_responsible_id_fkey";
ALTER TABLE "design_orders"       DROP CONSTRAINT IF EXISTS "design_orders_assistant_id_fkey";
ALTER TABLE "sample_orders"       DROP CONSTRAINT IF EXISTS "sample_orders_responsible_id_fkey";
ALTER TABLE "sample_orders"       DROP CONSTRAINT IF EXISTS "sample_orders_assistant_id_fkey";
ALTER TABLE "engineering_changes" DROP CONSTRAINT IF EXISTS "engineering_changes_requested_by_id_fkey";
ALTER TABLE "engineering_changes" DROP CONSTRAINT IF EXISTS "engineering_changes_approved_by_id_fkey";

-- 单据负责人字段旧值可能指向客户 Contact；迁移后这些行必须指向 User，故置空
UPDATE "design_orders"       SET "responsible_id" = NULL WHERE "responsible_id" IS NOT NULL AND "responsible_id" NOT IN (SELECT "id" FROM "users");
UPDATE "design_orders"       SET "assistant_id"   = NULL WHERE "assistant_id"   IS NOT NULL AND "assistant_id"   NOT IN (SELECT "id" FROM "users");
UPDATE "sample_orders"       SET "responsible_id" = NULL WHERE "responsible_id" IS NOT NULL AND "responsible_id" NOT IN (SELECT "id" FROM "users");
UPDATE "sample_orders"       SET "assistant_id"   = NULL WHERE "assistant_id"   IS NOT NULL AND "assistant_id"   NOT IN (SELECT "id" FROM "users");
UPDATE "engineering_changes" SET "requested_by_id" = NULL WHERE "requested_by_id" IS NOT NULL AND "requested_by_id" NOT IN (SELECT "id" FROM "users");
UPDATE "engineering_changes" SET "approved_by_id"  = NULL WHERE "approved_by_id"  IS NOT NULL AND "approved_by_id"  NOT IN (SELECT "id" FROM "users");
UPDATE "customers"           SET "owner_id" = NULL WHERE "owner_id" IS NOT NULL AND "owner_id" NOT IN (SELECT "id" FROM "users");

-- ---------------------------------------------------------------------------
-- 4. 清空旧客户数据（用户决策：直接清空，以新 Customer 表为准）
--    contact_id 列语义已改为 Customer.id，旧历史/跟进记录全部失效，一并清空。
--    商机 / 报价单本身保留（仅丢失旧客户关联，contact_id 列稍后删除）。
-- ---------------------------------------------------------------------------
DELETE FROM "contact_ownership_history";
DELETE FROM "contact_activities";

-- ---------------------------------------------------------------------------
-- 5. 删除旧 contacts 表及不再使用的列
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS "contacts" CASCADE;
ALTER TABLE "deals"      DROP COLUMN IF EXISTS "contact_id";
ALTER TABLE "quotations" DROP COLUMN IF EXISTS "contact_id";

COMMIT;
