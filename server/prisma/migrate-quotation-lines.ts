import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const quotations = await prisma.quotation.findMany({
    where: { linesJson: { not: null } },
    select: { id: true, linesJson: true },
  });

  let migrated = 0;
  let skipped = 0;
  for (const q of quotations) {
    // 幂等：已有明细行的报价单跳过
    const existing = await prisma.quotationLine.findFirst({ where: { quotationId: q.id } });
    if (existing) {
      skipped++;
      continue;
    }

    let calc: unknown = null;
    try {
      calc = JSON.parse(q.linesJson ?? "");
    } catch {
      skipped++;
      continue;
    }
    // 仅迁移「单对象核算」；旧版「报价单明细数组」不在此迁移范围（保留 linesJson 回退读取）
    if (!calc || typeof calc !== "object" || Array.isArray(calc)) {
      skipped++;
      continue;
    }
    const obj = calc as Record<string, any>;
    const str = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
    const dec = (value: unknown): string | null => {
      const n = Number(value);
      return Number.isFinite(n) ? String(n) : null;
    };

    await prisma.quotationLine.create({
      data: {
        quotationId: q.id,
        position: 0,
        componentNo: "A",
        name: str(obj.productName) || "产品",
        mode: str(obj.mode) || "vinyl",
        material: str(obj.material),
        color: str(obj.color),
        hardness: str(obj.hardness),
        shore: str(obj.shore),
        weight: dec(obj.weight),
        unitQuantity: 1,
        unitCost: dec(obj.totalCost),
        unitPrice: dec(obj.exTaxPrice),
        calc: obj,
      },
    });
    migrated++;
  }
  console.log(`quotation_lines 迁移完成：迁移 ${migrated} 条，跳过 ${skipped} 条`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
