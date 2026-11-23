-- CreateTable
CREATE TABLE IF NOT EXISTS "contact_role_permissions" (
    "role" TEXT NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_role_permissions_pkey" PRIMARY KEY ("role")
);

-- Seed default business-role permissions.
INSERT INTO "contact_role_permissions" (
  "role", "can_view_all", "can_view_public", "can_view_own", "can_create",
  "can_edit_own", "can_edit_all", "can_archive", "can_claim", "can_release",
  "can_transfer", "can_assign", "can_configure", "can_view_history", "updated_at"
) VALUES
  ('business', false, true, true, true, true, false, false, true, true, false, false, false, false, CURRENT_TIMESTAMP),
  ('operations', false, true, true, true, true, false, false, true, true, false, false, false, false, CURRENT_TIMESTAMP),
  ('design', false, true, true, false, true, false, false, false, false, false, false, false, false, CURRENT_TIMESTAMP),
  ('purchase', false, true, true, true, true, false, false, true, true, false, false, false, false, CURRENT_TIMESTAMP),
  ('engineering', false, true, true, false, true, false, false, false, false, false, false, false, false, CURRENT_TIMESTAMP),
  ('quality', false, true, true, false, true, false, false, false, false, false, false, false, false, CURRENT_TIMESTAMP)
ON CONFLICT ("role") DO NOTHING;
