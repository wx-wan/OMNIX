-- 设计确认关联项目产品：补 project_product_id 外键
ALTER TABLE "design_confirmations"
    ADD CONSTRAINT "design_confirmations_project_product_id_fkey"
    FOREIGN KEY ("project_product_id") REFERENCES "project_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
