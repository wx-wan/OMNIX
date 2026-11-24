-- 产品主档 V1.0 人工回滚脚本（仅用于需要整体回退本迁移时；正常流程不执行）
-- 注意：会删除本迁移新建的表与其后写入的新业务数据；不会删除任何迁移前既有 products 行。
BEGIN;

DROP INDEX IF EXISTS "product_images_one_primary_per_product_key";
DROP INDEX IF EXISTS "products_processes_idx";
DROP INDEX IF EXISTS "products_tags_idx";
DROP INDEX IF EXISTS "products_category_id_idx";
DROP INDEX IF EXISTS "products_active_status_idx";
DROP INDEX IF EXISTS "products_custom_mode_idx";
DROP INDEX IF EXISTS "products_audience_idx";
DROP INDEX IF EXISTS "products_owner_id_idx";
DROP INDEX IF EXISTS "products_product_no_key";

DROP TABLE IF EXISTS "project_product_processes";
DROP TABLE IF EXISTS "project_product_specs";
DROP TABLE IF EXISTS "project_products";
DROP TABLE IF EXISTS "product_attachments";
DROP TABLE IF EXISTS "product_packages";
DROP TABLE IF EXISTS "product_process_configs";
DROP TABLE IF EXISTS "product_spec_versions";
DROP TABLE IF EXISTS "product_images";
DROP TABLE IF EXISTS "product_no_counters";

ALTER TABLE "products"
  DROP COLUMN IF EXISTS "active_status",
  DROP COLUMN IF EXISTS "custom_mode",
  DROP COLUMN IF EXISTS "model_no",
  DROP COLUMN IF EXISTS "name_en",
  DROP COLUMN IF EXISTS "name_pending",
  DROP COLUMN IF EXISTS "owner_id",
  DROP COLUMN IF EXISTS "processes",
  DROP COLUMN IF EXISTS "product_no",
  DROP COLUMN IF EXISTS "product_source",
  DROP COLUMN IF EXISTS "reference_lead_time_days",
  DROP COLUMN IF EXISTS "reference_moq",
  DROP COLUMN IF EXISTS "tags";

ALTER TABLE "product_categories" DROP COLUMN IF EXISTS "active";

UPDATE "products" SET "category_id" = NULL
WHERE "category_id" IN (
  'cat-toys','cat-pets','cat-injection','cat-silicone','cat-other',
  'cat-toys-vinyl-figure','cat-toys-bath','cat-toys-duck','cat-toys-designer','cat-toys-interactive',
  'cat-pets-toy','cat-pets-sound','cat-pets-puzzle','cat-pets-accessory','cat-pets-supplies',
  'cat-injection-structure','cat-injection-part','cat-injection-functional','cat-injection-custom',
  'cat-silicone-toy','cat-silicone-part','cat-silicone-daily','cat-other-unclassified'
);

DELETE FROM "product_categories" WHERE "id" IN (
  'cat-toys','cat-pets','cat-injection','cat-silicone','cat-other',
  'cat-toys-vinyl-figure','cat-toys-bath','cat-toys-duck','cat-toys-designer','cat-toys-interactive',
  'cat-pets-toy','cat-pets-sound','cat-pets-puzzle','cat-pets-accessory','cat-pets-supplies',
  'cat-injection-structure','cat-injection-part','cat-injection-functional','cat-injection-custom',
  'cat-silicone-toy','cat-silicone-part','cat-silicone-daily','cat-other-unclassified'
);

DELETE FROM "rbac_role_permissions"
WHERE "permission_id" IN (
  SELECT "id" FROM "rbac_permissions"
  WHERE "code" LIKE 'products.%' OR "code" LIKE 'project_products.%'
);

DELETE FROM "rbac_permissions"
WHERE "code" IN (
  'products.view','products.create','products.edit','products.archive','products.delete',
  'products.image.manage','products.spec.manage','products.process.manage',
  'products.package.manage','products.attachment.manage','products.category.manage',
  'project_products.view','project_products.manage'
);

COMMIT;
