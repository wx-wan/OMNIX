BEGIN;

-- 需求编号月度计数器：REQ{yyyyMM}{4位序号}，服务端事务内原子自增。
CREATE TABLE "requirement_no_counters" (
    "period" TEXT NOT NULL,
    "next_no" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "requirement_no_counters_pkey" PRIMARY KEY ("period")
);

-- 回填历史 REQyyyyMM#### 编号对应的下一个序号，避免与人工写入冲突。
INSERT INTO "requirement_no_counters" ("period", "next_no")
SELECT period, MAX(suffix)::int
FROM (
    SELECT substring("customer_product_no" from 4 for 6) AS period,
           substring("customer_product_no" from 10)::int AS suffix
    FROM "project_products"
    WHERE "customer_product_no" ~ '^REQ[0-9]{10}$'
) AS existing
GROUP BY period
ON CONFLICT ("period") DO UPDATE
SET "next_no" = GREATEST("requirement_no_counters"."next_no", EXCLUDED."next_no");

COMMIT;
