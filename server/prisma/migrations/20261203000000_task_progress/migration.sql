-- 任务表单进度持久化：未完成任务按回写百分比计，完成任务按 100% 计。
ALTER TABLE "tasks" ADD COLUMN "progress" INTEGER NOT NULL DEFAULT 0;

UPDATE "tasks"
SET "progress" = 100
WHERE "status" IN ('done', 'closed', 'completed');

-- 用同一口径回填项目总进度：所有任务/问题进度的平均值。
WITH item_progress AS (
  SELECT
    "project_id" AS pid,
    CASE
      WHEN "status" IN ('done', 'closed', 'completed') THEN 100
      ELSE LEAST(100, GREATEST(0, "progress"))
    END AS value
  FROM "tasks"
  UNION ALL
  SELECT
    "project_id" AS pid,
    CASE WHEN "status" IN ('done', 'closed', 'completed') THEN 100 ELSE 0 END AS value
  FROM "issues"
)
UPDATE "projects" AS p
SET "progress" = COALESCE((
  SELECT ROUND(AVG(value))::int
  FROM item_progress AS ip
  WHERE ip.pid = p."id"
), 0);
