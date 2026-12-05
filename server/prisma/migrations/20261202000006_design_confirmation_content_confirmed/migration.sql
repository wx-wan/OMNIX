-- 设计确认：补充「已核对上一个设计单内容」标记
ALTER TABLE "design_confirmations"
    ADD COLUMN IF NOT EXISTS "content_confirmed" BOOLEAN NOT NULL DEFAULT false;
