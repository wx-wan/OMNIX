-- Unified RBAC: system identities remain on contacts.role; business roles are managed here.
CREATE TABLE IF NOT EXISTS "rbac_roles" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "name_zh" TEXT,
  "type" TEXT NOT NULL DEFAULT 'business',
  "description" TEXT,
  "built_in" BOOLEAN NOT NULL DEFAULT false,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "data_scope" TEXT NOT NULL DEFAULT 'own_public',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "rbac_roles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "rbac_roles_code_key" ON "rbac_roles"("code");

CREATE TABLE IF NOT EXISTS "rbac_permissions" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "name_zh" TEXT,
  "module" TEXT NOT NULL,
  "resource" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "description" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "rbac_permissions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "rbac_permissions_code_key" ON "rbac_permissions"("code");

CREATE TABLE IF NOT EXISTS "rbac_role_permissions" (
  "role_id" TEXT NOT NULL,
  "permission_id" TEXT NOT NULL,
  "granted" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "rbac_role_permissions_pkey" PRIMARY KEY ("role_id", "permission_id")
);
CREATE INDEX IF NOT EXISTS "rbac_role_permissions_permission_idx" ON "rbac_role_permissions"("permission_id");

CREATE TABLE IF NOT EXISTS "rbac_member_roles" (
  "user_id" TEXT NOT NULL,
  "role_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" TEXT,
  CONSTRAINT "rbac_member_roles_pkey" PRIMARY KEY ("user_id", "role_id")
);
CREATE INDEX IF NOT EXISTS "rbac_member_roles_role_idx" ON "rbac_member_roles"("role_id");

CREATE TABLE IF NOT EXISTS "rbac_role_changes" (
  "id" TEXT NOT NULL,
  "role_id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "payload" JSONB,
  "operator_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "rbac_role_changes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "rbac_role_changes_role_idx" ON "rbac_role_changes"("role_id", "created_at");

INSERT INTO "rbac_roles" ("id","code","name","name_zh","type","description","built_in","active","data_scope","updated_at") VALUES
  ('role-super-admin','super_admin','Super admin','超级管理员','system','Full system access',true,true,'all',CURRENT_TIMESTAMP),
  ('role-admin','admin','Admin','管理员','system','System administrator',true,true,'all',CURRENT_TIMESTAMP),
  ('role-member','member','Member','成员','system','Regular member',true,true,'own_public',CURRENT_TIMESTAMP),
  ('role-viewer','viewer','Viewer','查看者','system','Read-only system identity',true,true,'own_public',CURRENT_TIMESTAMP),
  ('role-business','business','Business','业务','business','Sales and customer development',true,true,'own_public',CURRENT_TIMESTAMP),
  ('role-operations','operations','Operations','运营','business','Operations',true,true,'own_public',CURRENT_TIMESTAMP),
  ('role-design','design','Design','设计','business','Design',true,true,'own_public',CURRENT_TIMESTAMP),
  ('role-purchase','purchase','Purchase','采购','business','Purchasing',true,true,'own_public',CURRENT_TIMESTAMP),
  ('role-engineering','engineering','Engineering','工程','business','Engineering',true,true,'own_public',CURRENT_TIMESTAMP),
  ('role-quality','quality','Quality Control','质检','business','Quality control',true,true,'own_public',CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "rbac_permissions" ("id","code","name","name_zh","module","resource","action","description","updated_at") VALUES
  ('perm-contacts-view','contacts.view','View contacts','查看联系人','crm','contacts','view','View contacts in scope',CURRENT_TIMESTAMP),
  ('perm-contacts-create','contacts.create','Create contacts','新建联系人','crm','contacts','create','Create company or person contacts',CURRENT_TIMESTAMP),
  ('perm-contacts-edit','contacts.edit','Edit contacts','编辑联系人','crm','contacts','edit','Edit contacts in scope',CURRENT_TIMESTAMP),
  ('perm-contacts-archive','contacts.archive','Archive contacts','归档联系人','crm','contacts','archive','Archive contacts',CURRENT_TIMESTAMP),
  ('perm-contacts-delete','contacts.delete','Delete contacts','删除联系人','crm','contacts','delete','Delete contacts',CURRENT_TIMESTAMP),
  ('perm-contacts-pool-view','contacts.pool.view','View public pool','查看公海','crm','contact_pool','view','View public pool',CURRENT_TIMESTAMP),
  ('perm-contacts-pool-claim','contacts.pool.claim','Claim from public pool','领取公海联系人','crm','contact_pool','claim','Claim public contacts',CURRENT_TIMESTAMP),
  ('perm-contacts-pool-release','contacts.pool.release','Release own contacts','释放本人联系人','crm','contact_pool','release','Release own private contacts',CURRENT_TIMESTAMP),
  ('perm-contacts-transfer','contacts.transfer','Transfer contacts','转交联系人','crm','contacts','transfer','Transfer contacts to another member',CURRENT_TIMESTAMP),
  ('perm-contacts-assign','contacts.assign','Admin assignment','管理员分配联系人','crm','contacts','assign','Administrative assignment',CURRENT_TIMESTAMP),
  ('perm-contacts-activity-view','contacts.activity.view','View follow-ups','查看跟进记录','crm','contact_activity','view','View follow-up records',CURRENT_TIMESTAMP),
  ('perm-contacts-activity-create','contacts.activity.create','Create follow-ups','新增跟进','crm','contact_activity','create','Create effective follow-ups',CURRENT_TIMESTAMP),
  ('perm-contacts-card-upload','contacts.card.upload','Upload business card','上传名片','crm','contact_card','upload','Upload business card',CURRENT_TIMESTAMP),
  ('perm-contacts-card-replace','contacts.card.replace','Replace business card','替换名片','crm','contact_card','replace','Replace business card',CURRENT_TIMESTAMP),
  ('perm-contacts-config-manage','contacts.config.manage','Manage contact settings','联系人配置管理','crm','contact_settings','manage','Manage contact module settings',CURRENT_TIMESTAMP),
  ('perm-contacts-limit-manage','contacts.limit.manage','Manage private limits','私海上限管理','crm','contact_limits','manage','Manage private pool limits',CURRENT_TIMESTAMP),
  ('perm-contacts-history-view','contacts.history.view','View ownership history','查看归属历史','crm','contact_history','view','View full ownership history',CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

-- Super admin and admin receive all contact permissions.
INSERT INTO "rbac_role_permissions" ("role_id","permission_id","granted")
SELECT r.id, p.id, true FROM "rbac_roles" r CROSS JOIN "rbac_permissions" p
WHERE r.code IN ('super_admin','admin')
ON CONFLICT ("role_id","permission_id") DO UPDATE SET "granted" = true;

-- Viewer: read-only contact permissions.
INSERT INTO "rbac_role_permissions" ("role_id","permission_id","granted")
SELECT 'role-viewer', p.id, true FROM "rbac_permissions" p
WHERE p.code IN ('contacts.view','contacts.pool.view','contacts.activity.view')
ON CONFLICT ("role_id","permission_id") DO UPDATE SET "granted" = true;

-- Business role initial contact permissions from the approved matrix.
INSERT INTO "rbac_role_permissions" ("role_id","permission_id","granted")
SELECT 'role-business', p.id, true FROM "rbac_permissions" p
WHERE p.code IN (
  'contacts.view','contacts.create','contacts.edit','contacts.pool.view','contacts.pool.claim',
  'contacts.pool.release','contacts.activity.view','contacts.activity.create',
  'contacts.card.upload','contacts.card.replace'
)
ON CONFLICT ("role_id","permission_id") DO UPDATE SET "granted" = true;

INSERT INTO "rbac_role_permissions" ("role_id","permission_id","granted")
SELECT 'role-business', p.id, false FROM "rbac_permissions" p
WHERE p.code IN (
  'contacts.archive','contacts.delete','contacts.transfer','contacts.assign',
  'contacts.config.manage','contacts.limit.manage','contacts.history.view'
)
ON CONFLICT ("role_id","permission_id") DO UPDATE SET "granted" = false;

-- Other business roles start with read-only contact access.
INSERT INTO "rbac_role_permissions" ("role_id","permission_id","granted")
SELECT r.id, p.id, true FROM "rbac_roles" r CROSS JOIN "rbac_permissions" p
WHERE r.code IN ('operations','design','purchase','engineering','quality')
  AND p.code IN ('contacts.view','contacts.pool.view','contacts.activity.view')
ON CONFLICT ("role_id","permission_id") DO UPDATE SET "granted" = true;

-- Migrate saved ContactRolePermission booleans into the unified RBAC tables.
INSERT INTO "rbac_role_permissions" ("role_id","permission_id","granted")
SELECT CONCAT('role-', crp.role), p.id, CASE p.code
  WHEN 'contacts.view' THEN crp.can_view_own
  WHEN 'contacts.create' THEN crp.can_create
  WHEN 'contacts.edit' THEN crp.can_edit_own
  WHEN 'contacts.archive' THEN crp.can_archive
  WHEN 'contacts.delete' THEN crp.can_archive
  WHEN 'contacts.pool.view' THEN crp.can_view_public
  WHEN 'contacts.pool.claim' THEN crp.can_claim
  WHEN 'contacts.pool.release' THEN crp.can_release
  WHEN 'contacts.transfer' THEN crp.can_transfer
  WHEN 'contacts.assign' THEN crp.can_assign
  WHEN 'contacts.activity.view' THEN crp.can_view_own
  WHEN 'contacts.activity.create' THEN crp.can_edit_own
  WHEN 'contacts.card.upload' THEN crp.can_edit_own
  WHEN 'contacts.card.replace' THEN crp.can_edit_own
  WHEN 'contacts.config.manage' THEN crp.can_configure
  WHEN 'contacts.limit.manage' THEN crp.can_configure
  WHEN 'contacts.history.view' THEN crp.can_view_history
  ELSE false END
FROM "contact_role_permissions" crp
JOIN "rbac_permissions" p ON true
JOIN "rbac_roles" r ON r.code = crp.role
ON CONFLICT ("role_id","permission_id") DO UPDATE SET "granted" = EXCLUDED."granted";

-- Default business role assignment for existing regular members.
INSERT INTO "rbac_member_roles" ("user_id","role_id")
SELECT c.id, 'role-business' FROM "contacts" c
WHERE c.type = 'user' AND COALESCE(c.role,'user') = 'user' AND c.archived = false
ON CONFLICT ("user_id","role_id") DO NOTHING;

-- Remove legacy contact-specific permission tables after migration.
DROP TABLE IF EXISTS "contact_permissions";
DROP TABLE IF EXISTS "contact_role_permissions";
