BEGIN;

-- AlterTable
ALTER TABLE "project_products" ADD COLUMN     "category_id" TEXT,
ADD COLUMN     "customer_id" TEXT;

-- CreateTable
CREATE TABLE "project_product_attachments" (
    "id" TEXT NOT NULL,
    "project_product_id" TEXT NOT NULL,
    "file_type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "version" TEXT,
    "remark" TEXT,
    "uploaded_by_id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_product_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_product_attachments_project_product_id_file_type_idx" ON "project_product_attachments"("project_product_id", "file_type");

-- CreateIndex
CREATE INDEX "project_products_category_id_idx" ON "project_products"("category_id");

-- CreateIndex
CREATE INDEX "project_products_customer_id_customer_product_no_idx" ON "project_products"("customer_id", "customer_product_no");

-- AddForeignKey
ALTER TABLE "project_product_attachments" ADD CONSTRAINT "project_product_attachments_project_product_id_fkey" FOREIGN KEY ("project_product_id") REFERENCES "project_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 回填：历史 task-form 快照里的 categoryId → 专用列
UPDATE "project_products" pp
SET "category_id" = pp."process_requirements"->>'categoryId'
WHERE pp."category_id" IS NULL
  AND pp."process_requirements" IS NOT NULL
  AND pp."process_requirements" ? 'categoryId';

-- 回填：客户维度取自项目所属客户，供客户产品编号去重
UPDATE "project_products" pp
SET "customer_id" = p."customer_id"
FROM "projects" p
WHERE pp."project_id" = p."id"
  AND pp."customer_id" IS NULL
  AND p."customer_id" IS NOT NULL;

-- 客户产品编号按客户去重（仅未软删且编号非空）
CREATE UNIQUE INDEX IF NOT EXISTS "project_products_customer_product_no_key"
ON "project_products"("customer_id", "customer_product_no")
WHERE "deleted_at" IS NULL
  AND "customer_id" IS NOT NULL
  AND "customer_product_no" IS NOT NULL
  AND btrim("customer_product_no") <> '';

COMMIT;

