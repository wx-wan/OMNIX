-- 首选项默认事项标记：项目内不允许删除
ALTER TABLE "tasks" ADD COLUMN "from_defaults" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "issues" ADD COLUMN "from_defaults" BOOLEAN NOT NULL DEFAULT false;

-- 存量回填：任务按确定性 id（task-<projectId>-<stage>-<index>）识别默认事项；
-- 其余按 workspace.defaults 的 title+action+sprint 匹配（旧前端种子路径）。
UPDATE "tasks" SET "from_defaults" = true WHERE "id" LIKE 'task-%';
UPDATE "tasks" t SET "from_defaults" = true
FROM "settings" s,
     jsonb_array_elements(s.value::jsonb->'stages') stage,
     jsonb_array_elements(stage->'defaultTasks') item
WHERE s."key" = 'workspace.defaults'
  AND t."sprint_id" = stage->>'key'
  AND t."title" = item->>'title'
  AND (t."action" = COALESCE(item->>'action', '') OR (item->>'action') IS NULL AND COALESCE(t."action", '') = '');
UPDATE "issues" i SET "from_defaults" = true
FROM "settings" s,
     jsonb_array_elements(s.value::jsonb->'stages') stage,
     jsonb_array_elements(stage->'defaultIssues') item
WHERE s."key" = 'workspace.defaults'
  AND i."sprint_id" = stage->>'key'
  AND i."title" = item->>'title'
  AND (i."action" = COALESCE(item->>'action', '') OR (item->>'action') IS NULL AND COALESCE(i."action", '') = '');
