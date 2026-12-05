ALTER TABLE "design_orders" ADD COLUMN IF NOT EXISTS "development_target" TEXT;

CREATE TABLE IF NOT EXISTS "product_development_info" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "development_target" TEXT,
    "color_no" TEXT,
    "weight" TEXT,
    "sample_quantity" INTEGER,
    "functional_requirement" TEXT,
    "acceptance_criteria" TEXT,
    "packaging_length" DECIMAL(10,2),
    "packaging_width" DECIMAL(10,2),
    "packaging_height" DECIMAL(10,2),
    "packaging_requirement" TEXT,
    "remark" TEXT,
    "attachments" JSONB,
    "source_design_order_id" TEXT,
    "source_project_product_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_development_info_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "product_development_info_product_id_key" ON "product_development_info"("product_id");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'product_development_info_product_id_fkey'
    ) THEN
        ALTER TABLE "product_development_info" ADD CONSTRAINT "product_development_info_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END
$$;
