-- 事项完成时间：状态首次进入 done/closed 时写入，退出完成态时清空
ALTER TABLE "tasks"
    ADD COLUMN IF NOT EXISTS "completed_at" TIMESTAMP(3);

-- 存量已完成任务回填：无更精确来源时使用最后更新时间
UPDATE "tasks"
SET "completed_at" = "updatedAt"
WHERE "completed_at" IS NULL
  AND "status" IN ('done', 'closed');
