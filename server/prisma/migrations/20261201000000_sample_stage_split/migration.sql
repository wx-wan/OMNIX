-- 样品阶段拆分：业务样品登记 / 设计任务 / 打样与寄样均引用项目产品需求。

-- CreateTable
CREATE TABLE "sample_requests" (
    "id" TEXT NOT NULL,
    "number" TEXT,
    "project_id" TEXT NOT NULL,
    "project_product_id" TEXT NOT NULL,
    "source_task_id" TEXT,
    "source" TEXT NOT NULL DEFAULT 'internal',
    "sample_type" TEXT,
    "quantity" INTEGER,
    "required_completion" TIMESTAMP(3),
    "details" JSONB,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "created_by" TEXT,
    "deleted_at" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sample_requests_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "design_orders"
    ADD COLUMN "number" TEXT,
    ADD COLUMN "project_id" TEXT,
    ADD COLUMN "project_product_id" TEXT,
    ADD COLUMN "source_task_id" TEXT,
    ADD COLUMN "work_type" TEXT NOT NULL DEFAULT 'design',
    ADD COLUMN "task_category" TEXT,
    ADD COLUMN "deliverables" TEXT,
    ADD COLUMN "details" JSONB,
    ALTER COLUMN "product_id" DROP NOT NULL,
    ALTER COLUMN "productName" DROP NOT NULL,
    ALTER COLUMN "productType" SET DEFAULT 'design';

-- AlterTable
ALTER TABLE "sample_orders"
    ADD COLUMN "number" TEXT,
    ADD COLUMN "project_id" TEXT,
    ADD COLUMN "project_product_id" TEXT,
    ADD COLUMN "sample_request_id" TEXT,
    ADD COLUMN "source_task_id" TEXT,
    ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'sampling',
    ADD COLUMN "details" JSONB,
    ALTER COLUMN "design_order_id" DROP NOT NULL,
    ALTER COLUMN "sampleType" SET DEFAULT 'new_development';

-- CreateIndex
CREATE UNIQUE INDEX "sample_requests_number_key" ON "sample_requests"("number");
CREATE INDEX "sample_requests_project_id_idx" ON "sample_requests"("project_id");
CREATE INDEX "sample_requests_project_product_id_idx" ON "sample_requests"("project_product_id");
CREATE INDEX "sample_requests_source_task_id_idx" ON "sample_requests"("source_task_id");

CREATE UNIQUE INDEX "design_orders_number_key" ON "design_orders"("number");
CREATE INDEX "design_orders_project_id_idx" ON "design_orders"("project_id");
CREATE INDEX "design_orders_project_product_id_idx" ON "design_orders"("project_product_id");
CREATE INDEX "design_orders_source_task_id_idx" ON "design_orders"("source_task_id");

CREATE UNIQUE INDEX "sample_orders_number_key" ON "sample_orders"("number");
CREATE INDEX "sample_orders_project_id_idx" ON "sample_orders"("project_id");
CREATE INDEX "sample_orders_project_product_id_idx" ON "sample_orders"("project_product_id");
CREATE INDEX "sample_orders_sample_request_id_idx" ON "sample_orders"("sample_request_id");
CREATE INDEX "sample_orders_source_task_id_idx" ON "sample_orders"("source_task_id");

-- AddForeignKey
ALTER TABLE "sample_requests" ADD CONSTRAINT "sample_requests_project_product_id_fkey" FOREIGN KEY ("project_product_id") REFERENCES "project_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "design_orders" ADD CONSTRAINT "design_orders_project_product_id_fkey" FOREIGN KEY ("project_product_id") REFERENCES "project_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sample_orders" ADD CONSTRAINT "sample_orders_project_product_id_fkey" FOREIGN KEY ("project_product_id") REFERENCES "project_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sample_orders" ADD CONSTRAINT "sample_orders_sample_request_id_fkey" FOREIGN KEY ("sample_request_id") REFERENCES "sample_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 历史关联改为可空，新流程允许设计/打样直接引用项目产品需求。
ALTER TABLE "design_orders" DROP CONSTRAINT IF EXISTS "design_orders_product_id_fkey";
ALTER TABLE "design_orders" ADD CONSTRAINT "design_orders_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sample_orders" DROP CONSTRAINT IF EXISTS "sample_orders_design_order_id_fkey";
ALTER TABLE "sample_orders" ADD CONSTRAINT "sample_orders_design_order_id_fkey" FOREIGN KEY ("design_order_id") REFERENCES "design_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
