-- 报价反馈闭环（2026-12-06）：报价主表新增反馈/版本/跟进字段，新增反馈、评估、跟进与销售订单表。
-- 纯增量脚本：仅 ADD COLUMN / CREATE TABLE / CREATE INDEX，无 DROP。

-- AlterTable
ALTER TABLE "quotations"
    ADD COLUMN "owner_id" TEXT,
    ADD COLUMN "contact_id" TEXT,
    ADD COLUMN "sent_at" TIMESTAMP(3),
    ADD COLUMN "feedback_status" TEXT NOT NULL DEFAULT 'unfed',
    ADD COLUMN "result" TEXT NOT NULL DEFAULT 'pending',
    ADD COLUMN "current_revision_id" TEXT,
    ADD COLUMN "sales_order_id" TEXT,
    ADD COLUMN "next_follow_up_at" TIMESTAMP(3),
    ADD COLUMN "last_reminder_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "quotation_revisions" (
    "id" TEXT NOT NULL,
    "quotation_id" TEXT NOT NULL REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "version_no" INTEGER NOT NULL,
    "parent_revision_id" TEXT,
    "reason" TEXT,
    "lines_snapshot" JSONB,
    "calculation_snapshot" JSONB,
    "document_json" TEXT,
    "amount" DECIMAL(12,2),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quotation_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_feedbacks" (
    "id" TEXT NOT NULL,
    "quotation_id" TEXT NOT NULL REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "revision_id" TEXT,
    "source_task_id" TEXT,
    "round" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "draft" BOOLEAN NOT NULL DEFAULT true,
    "feedback_time" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3),
    "competition" TEXT,
    "customer_feedback" TEXT,
    "next_follow_up_at" TIMESTAMP(3),
    "owner_id" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotation_feedbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_feedback_lines" (
    "id" TEXT NOT NULL,
    "feedback_id" TEXT NOT NULL REFERENCES "quotation_feedbacks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "quotation_line_id" TEXT,
    "product_name" TEXT NOT NULL,
    "price_feedback" TEXT,
    "product_feedback" TEXT,
    "moq_feedback" TEXT,
    "delivery_feedback" TEXT,
    "packaging_feedback" TEXT,
    "target_price" DECIMAL(12,2),
    "target_quantity" INTEGER,
    "modification_requirement" TEXT,
    "final_result" TEXT,
    "final_quantity" INTEGER,
    "final_price" DECIMAL(12,2),
    "loss_reason" TEXT,
    "competitor" TEXT,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quotation_feedback_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_evaluations" (
    "id" TEXT NOT NULL,
    "feedback_id" TEXT NOT NULL REFERENCES "quotation_feedbacks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "need_reprice" BOOLEAN NOT NULL DEFAULT false,
    "need_engineering" BOOLEAN NOT NULL DEFAULT false,
    "need_resample" BOOLEAN NOT NULL DEFAULT false,
    "adjust_material" BOOLEAN NOT NULL DEFAULT false,
    "adjust_process" BOOLEAN NOT NULL DEFAULT false,
    "adjust_package" BOOLEAN NOT NULL DEFAULT false,
    "special_price" BOOLEAN NOT NULL DEFAULT false,
    "preliminary_reason" TEXT,
    "business_analysis" TEXT,
    "supervisor_opinion" TEXT,
    "approval_status" TEXT NOT NULL DEFAULT 'not_required',
    "approver_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "gross_margin" DECIMAL(12,4),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotation_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_follow_ups" (
    "id" TEXT NOT NULL,
    "quotation_id" TEXT NOT NULL REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "feedback_id" TEXT REFERENCES "quotation_feedbacks"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "due_at" TIMESTAMP(3),
    "owner_id" TEXT,
    "channel" TEXT,
    "content" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "created_by_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quotation_follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_orders" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "quotation_id" TEXT NOT NULL REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "revision_id" TEXT,
    "customer_id" TEXT,
    "project_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "amount" DECIMAL(12,2),
    "order_date" TIMESTAMP(3),
    "owner_id" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_order_lines" (
    "id" TEXT NOT NULL,
    "sales_order_id" TEXT NOT NULL REFERENCES "sales_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "quotation_line_id" TEXT,
    "product_name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quotations_feedback_status_idx" ON "quotations"("feedback_status");
CREATE INDEX "quotations_next_follow_up_at_idx" ON "quotations"("next_follow_up_at");

CREATE UNIQUE INDEX "quotation_revisions_quotation_id_version_no_key" ON "quotation_revisions"("quotation_id", "version_no");
CREATE INDEX "quotation_revisions_quotation_id_idx" ON "quotation_revisions"("quotation_id");

CREATE INDEX "quotation_feedbacks_quotation_id_round_idx" ON "quotation_feedbacks"("quotation_id", "round");
CREATE INDEX "quotation_feedbacks_source_task_id_idx" ON "quotation_feedbacks"("source_task_id");

CREATE INDEX "quotation_feedback_lines_feedback_id_idx" ON "quotation_feedback_lines"("feedback_id");
CREATE INDEX "quotation_feedback_lines_quotation_line_id_idx" ON "quotation_feedback_lines"("quotation_line_id");

CREATE UNIQUE INDEX "quotation_evaluations_feedback_id_key" ON "quotation_evaluations"("feedback_id");

CREATE INDEX "quotation_follow_ups_quotation_id_idx" ON "quotation_follow_ups"("quotation_id");
CREATE INDEX "quotation_follow_ups_feedback_id_idx" ON "quotation_follow_ups"("feedback_id");
CREATE INDEX "quotation_follow_ups_due_at_idx" ON "quotation_follow_ups"("due_at");

CREATE UNIQUE INDEX "sales_orders_number_key" ON "sales_orders"("number");
CREATE INDEX "sales_orders_quotation_id_idx" ON "sales_orders"("quotation_id");
CREATE INDEX "sales_orders_customer_id_idx" ON "sales_orders"("customer_id");
CREATE INDEX "sales_orders_project_id_idx" ON "sales_orders"("project_id");

CREATE INDEX "sales_order_lines_sales_order_id_idx" ON "sales_order_lines"("sales_order_id");
CREATE INDEX "sales_order_lines_quotation_line_id_idx" ON "sales_order_lines"("quotation_line_id");
