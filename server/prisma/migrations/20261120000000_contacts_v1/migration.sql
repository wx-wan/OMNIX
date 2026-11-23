-- Contacts V1.0: ownership, private/public pools, follow-up, protection, settings, notifications

-- 历史遗漏字段：实际开发库已存在，此处用 IF NOT EXISTS 保证迁移可重复安全执行
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "business_card_front" JSONB;
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "business_card_back" JSONB;

-- Contact current ownership
ALTER TABLE "contacts"
  ADD COLUMN IF NOT EXISTS "owner_id" TEXT,
  ADD COLUMN IF NOT EXISTS "pool" TEXT NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS "entered_private_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "last_effective_followup_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "next_recycle_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "last_recycled_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "owner_version" INTEGER NOT NULL DEFAULT 0;

-- Existing historical customer/supplier contacts start in public pool with no owner.
UPDATE "contacts" SET "pool" = 'public', "owner_id" = NULL WHERE "owner_id" IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contacts_pool_check') THEN
    ALTER TABLE "contacts" ADD CONSTRAINT "contacts_pool_check" CHECK ("pool" IN ('public','private'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contacts_owner_pool_check') THEN
    ALTER TABLE "contacts" ADD CONSTRAINT "contacts_owner_pool_check" CHECK (("pool" = 'public' AND "owner_id" IS NULL) OR ("pool" = 'private' AND "owner_id" IS NOT NULL));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contacts_owner_id_fkey') THEN
    ALTER TABLE "contacts" ADD CONSTRAINT "contacts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "contacts_pool_owner_idx" ON "contacts"("pool", "owner_id");
CREATE INDEX IF NOT EXISTS "contacts_next_recycle_idx" ON "contacts"("next_recycle_at");

CREATE TABLE IF NOT EXISTS "contact_ownership_history" (
  "id" TEXT NOT NULL,
  "contact_id" TEXT NOT NULL,
  "from_owner_id" TEXT,
  "to_owner_id" TEXT,
  "from_pool" TEXT,
  "to_pool" TEXT,
  "operation_type" TEXT NOT NULL,
  "operator_id" TEXT,
  "reason" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_ownership_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "contact_ownership_history_contact_created_idx" ON "contact_ownership_history"("contact_id","created_at");
CREATE INDEX IF NOT EXISTS "contact_ownership_history_operator_idx" ON "contact_ownership_history"("operator_id");

CREATE TABLE IF NOT EXISTS "contact_activities" (
  "id" TEXT NOT NULL,
  "contact_id" TEXT NOT NULL,
  "contact_person_id" TEXT,
  "operator_id" TEXT,
  "activity_type" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "is_effective_followup" BOOLEAN NOT NULL DEFAULT false,
  "happened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_activities_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "contact_activities_contact_happened_idx" ON "contact_activities"("contact_id","happened_at");
CREATE INDEX IF NOT EXISTS "contact_activities_operator_idx" ON "contact_activities"("operator_id");

CREATE TABLE IF NOT EXISTS "contact_permissions" (
  "user_id" TEXT NOT NULL,
  "can_view_all" BOOLEAN NOT NULL DEFAULT false,
  "can_view_public" BOOLEAN NOT NULL DEFAULT true,
  "can_view_own" BOOLEAN NOT NULL DEFAULT true,
  "can_create" BOOLEAN NOT NULL DEFAULT true,
  "can_edit_own" BOOLEAN NOT NULL DEFAULT true,
  "can_edit_all" BOOLEAN NOT NULL DEFAULT false,
  "can_archive" BOOLEAN NOT NULL DEFAULT false,
  "can_claim" BOOLEAN NOT NULL DEFAULT true,
  "can_release" BOOLEAN NOT NULL DEFAULT true,
  "can_transfer" BOOLEAN NOT NULL DEFAULT false,
  "can_assign" BOOLEAN NOT NULL DEFAULT false,
  "can_configure" BOOLEAN NOT NULL DEFAULT false,
  "can_view_history" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_permissions_pkey" PRIMARY KEY ("user_id")
);

CREATE TABLE IF NOT EXISTS "contact_settings" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "scope" TEXT NOT NULL DEFAULT 'global',
  "user_id" TEXT,
  "recycle_days" INTEGER,
  "warning_days" INTEGER,
  "auto_recycle_enabled" BOOLEAN NOT NULL DEFAULT true,
  "protect_deal" BOOLEAN NOT NULL DEFAULT true,
  "protect_sample" BOOLEAN NOT NULL DEFAULT true,
  "protect_order" BOOLEAN NOT NULL DEFAULT true,
  "private_limit" INTEGER,
  "updated_by" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contact_settings_key_key" UNIQUE ("key")
);
CREATE INDEX IF NOT EXISTS "contact_settings_scope_user_idx" ON "contact_settings"("scope","user_id");

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "entity_type" TEXT,
  "entity_id" TEXT,
  "dedupe_key" TEXT,
  "read_at" TIMESTAMP(3),
  "expires_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "notifications_user_dedupe_key" ON "notifications"("user_id","dedupe_key");
CREATE INDEX IF NOT EXISTS "notifications_user_read_idx" ON "notifications"("user_id","read_at");

CREATE TABLE IF NOT EXISTS "recycle_job_logs" (
  "id" TEXT NOT NULL,
  "job_type" TEXT NOT NULL,
  "period_key" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'running',
  "processed_count" INTEGER NOT NULL DEFAULT 0,
  "failed_count" INTEGER NOT NULL DEFAULT 0,
  "message" TEXT,
  "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finished_at" TIMESTAMP(3),
  CONSTRAINT "recycle_job_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recycle_job_logs_job_period_key" UNIQUE ("job_type","period_key")
);

-- Deal lifecycle end state
ALTER TABLE "deals"
  ADD COLUMN IF NOT EXISTS "lifecycle_status" TEXT NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS "closed_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "close_result" TEXT;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deals_lifecycle_status_check') THEN
    ALTER TABLE "deals" ADD CONSTRAINT "deals_lifecycle_status_check" CHECK ("lifecycle_status" IN ('open','won','lost','cancelled'));
  END IF;
END $$;
