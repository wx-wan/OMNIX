-- AlterTable
ALTER TABLE "products" ADD COLUMN     "artifact_kind" TEXT,
ADD COLUMN     "created_by" TEXT,
ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "project_id" TEXT,
ADD COLUMN     "requirement_no" TEXT,
ADD COLUMN     "source_issue_id" TEXT,
ADD COLUMN     "source_ref_id" TEXT,
ADD COLUMN     "source_stage_key" TEXT,
ADD COLUMN     "source_task_id" TEXT,
ADD COLUMN     "source_type" TEXT,
ADD COLUMN     "stage_key" TEXT,
ADD COLUMN     "updated_by" TEXT;

-- CreateTable
CREATE TABLE "product_artifacts" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "project_id" TEXT,
    "task_id" TEXT,
    "issue_id" TEXT,
    "stage_key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "revision" TEXT NOT NULL DEFAULT 'A',
    "source_type" TEXT,
    "source_ref_id" TEXT,
    "payload" JSONB NOT NULL,
    "created_by_id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_artifacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_artifacts_product_id_idx" ON "product_artifacts"("product_id");

-- CreateIndex
CREATE INDEX "product_artifacts_project_id_idx" ON "product_artifacts"("project_id");

-- CreateIndex
CREATE INDEX "product_artifacts_task_id_idx" ON "product_artifacts"("task_id");

-- CreateIndex
CREATE INDEX "product_artifacts_stage_key_kind_idx" ON "product_artifacts"("stage_key", "kind");

-- CreateIndex
CREATE INDEX "products_project_id_idx" ON "products"("project_id");

-- CreateIndex
CREATE INDEX "products_source_task_id_idx" ON "products"("source_task_id");

-- CreateIndex
CREATE INDEX "products_source_issue_id_idx" ON "products"("source_issue_id");

-- CreateIndex
CREATE INDEX "products_stage_key_idx" ON "products"("stage_key");

-- CreateIndex
CREATE INDEX "products_artifact_kind_idx" ON "products"("artifact_kind");

-- AddForeignKey
ALTER TABLE "product_artifacts" ADD CONSTRAINT "product_artifacts_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

