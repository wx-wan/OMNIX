-- 设计确认：确认上一个设计单的成果，登记设计文件/设计稿、交稿与实际完成时间、业务确认结论与延期原因
CREATE TABLE "design_confirmations" (
    "id" TEXT NOT NULL,
    "number" TEXT,
    "project_id" TEXT,
    "project_product_id" TEXT,
    "source_task_id" TEXT,
    "design_order_id" TEXT,
    "design_order_snapshot" JSONB,
    "design_files" JSONB,
    "design_drafts" JSONB,
    "due_date" TIMESTAMP(3),
    "actual_completed_at" TIMESTAMP(3),
    "cycle_days" INTEGER,
    "business_confirm_result" TEXT,
    "business_confirm_remark" TEXT,
    "business_confirmed_by" TEXT,
    "business_confirmed_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "delay_reason" TEXT,
    "remark" TEXT,
    "created_by" TEXT,
    "deleted_at" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "design_confirmations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "design_confirmations_number_key" ON "design_confirmations"("number");
CREATE INDEX "design_confirmations_project_id_idx" ON "design_confirmations"("project_id");
CREATE INDEX "design_confirmations_source_task_id_idx" ON "design_confirmations"("source_task_id");
CREATE INDEX "design_confirmations_project_product_id_idx" ON "design_confirmations"("project_product_id");
CREATE INDEX "design_confirmations_design_order_id_idx" ON "design_confirmations"("design_order_id");

ALTER TABLE "design_confirmations"
    ADD CONSTRAINT "design_confirmations_design_order_id_fkey"
    FOREIGN KEY ("design_order_id") REFERENCES "design_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
