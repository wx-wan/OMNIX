-- AlterTable
ALTER TABLE "quotations" ADD COLUMN     "project_id" TEXT;

-- Backfill project id from legacy calculation snapshot
UPDATE "quotations"
SET "project_id" = substring("lines_json" from '"projectId"[[:space:]]*:[[:space:]]*"([^"]+)"')
WHERE "project_id" IS NULL
  AND "lines_json" LIKE '%projectId%';

-- CreateIndex
CREATE INDEX "quotations_project_id_idx" ON "quotations"("project_id");

