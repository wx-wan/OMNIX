-- 设计确认：时间戳列与 Prisma 默认命名保持一致（createdAt / updatedAt）
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'design_confirmations' AND column_name = 'created_at'
  ) THEN
    ALTER TABLE "design_confirmations" RENAME COLUMN "created_at" TO "createdAt";
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'design_confirmations' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE "design_confirmations" RENAME COLUMN "updated_at" TO "updatedAt";
  END IF;
END $$;
