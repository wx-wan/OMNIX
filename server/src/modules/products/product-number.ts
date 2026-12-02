import type { Prisma } from "@prisma/client";

/**
 * 原子生成产品编号 P{yyyyMM}{4位序号}。
 * 计数器表 product_no_counters 由迁移创建，按 (period) 冲突时自增，
 * 数据库级 UPSERT 保证并发创建不会拿到相同编号。
 */
export async function nextProductNo(tx: Prisma.TransactionClient): Promise<string> {
  const now = new Date();
  const period = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const counter = await tx.productNoCounter.upsert({
    where: { period },
    create: { period, nextNo: 1 },
    update: { nextNo: { increment: 1 } },
  });
  return `P${period}${String(counter.nextNo).padStart(4, "0")}`;
}

/**
 * 原子生成需求编号 REQ{yyyyMM}{4位序号}。
 * 计数器表 requirement_no_counters 按 period 行级 UPSERT，保证并发提交不重号。
 */
export async function nextRequirementNo(tx: Prisma.TransactionClient): Promise<string> {
  const now = new Date();
  const period = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const counter = await tx.requirementNoCounter.upsert({
    where: { period },
    create: { period, nextNo: 1 },
    update: { nextNo: { increment: 1 } },
  });
  return `REQ${period}${String(counter.nextNo).padStart(4, "0")}`;
}
