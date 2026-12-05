import quotationTemplate from "@/assets/quotation-template.json";
import type { QuotationRecord } from "@/api/quotations/use-quotations";
import type { QuotationLineRecord } from "@/api/quotations/use-quotation-lines";
import { computeTotals, type LineItem, type TemplateData } from "./quotationFields";
import { expandSnapshot, lettersToCol } from "./univerLoop";
import { downloadUniverSnapshot } from "./univerToXlsx";

const readRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

type MutableSnapshot = {
  sheets?: Record<string, { cellData?: Record<string, Record<string, { v?: unknown }>> }>;
};

/** 覆盖模板表头里的示例值，避免静默导出时残留旧产品信息。 */
function setCellValue(snapshot: unknown, address: string, value: string) {
  const match = /^([A-Z]+)(\d+)$/.exec(address);
  if (!match) return;
  const row = Number(match[2]) - 1;
  const col = lettersToCol(match[1]);
  const sheet = Object.values((snapshot as MutableSnapshot).sheets ?? {})[0];
  const cell = sheet?.cellData?.[String(row)]?.[String(col)];
  if (cell) cell.v = value;
}

/** 当前报价记录 → 模板渲染数据：优先按部件级（quotation_lines）渲染，缺明细行时回退旧单对象。 */
export function buildQuotationTemplateData(
  quotation: QuotationRecord,
  t: (key: string) => string,
  lines?: QuotationLineRecord[],
  demandQuantityMap?: Map<string, number>,
): TemplateData {
  const customerName = quotation.customerName ?? "";

  let raw: Omit<LineItem, "amount" | "tax">[];
  if (lines?.length) {
    raw = lines.map((line) => {
      const calc = readRecord(line.calc);
      const pricing = readRecord(calc.pricing);
      const mode = line.mode === "injection" ? "Injection" : "Vinyl";
      const weight = Number(line.weight ?? 0) || 0;
      const taxRate = Number(pricing.taxRate ?? 0) * 100;
      const demand = demandQuantityMap?.get(line.projectProductId ?? "") ?? 1;
      return {
        name: line.name,
        description: `${t(mode)} · ${weight}g`,
        quantity: (line.unitQuantity ?? 1) * demand,
        unit: t("PCS"),
        price: Number(line.unitPrice ?? 0) || 0,
        discount: 0,
        taxRate,
      };
    });
  } else {
    const calc = readRecord(quotation.calculation);
    const pricing = readRecord(calc.pricing);
    const quantity = Number(pricing.quantity ?? 1) || 1;
    const price = Number(calc.exTaxPrice ?? quotation.amount ?? 0) || 0;
    const taxRate = Number(pricing.taxRate ?? 0) * 100;
    const mode = calc.mode === "injection" ? "Injection" : "Vinyl";
    const weight = Number(calc.weight ?? 0) || 0;
    raw = [
      {
        name: String(calc.productName ?? quotation.notes ?? quotation.number ?? ""),
        description: `${t(mode)} · ${weight}g`,
        quantity,
        unit: t("PCS"),
        price,
        discount: 0,
        taxRate,
      },
    ];
  }
  const { lines: computedLines, totals } = computeTotals(raw, false);

  return {
    customer: customerName
      ? {
          name: customerName,
          company: customerName,
          country: "",
          email: "",
          phone: "",
          website: "",
          customerType: "",
        }
      : null,
    quotation: {
      number: quotation.number ?? "",
      date: new Date(quotation.updatedAt).toISOString().slice(0, 10),
      validUntil: quotation.validUntil?.slice(0, 10) ?? "",
      deliveryDate: quotation.deliveryDate?.slice(0, 10) ?? "",
      paymentTerms: quotation.paymentTerms ?? "",
      tradeTerms: quotation.tradeTerms ?? "",
      shippingAddress: quotation.shippingAddress ?? "",
      notes: quotation.notes ?? "",
      priceIncludeTax: false,
    },
    totals,
    lines: computedLines,
  };
}

/** 模板快照 + 当前报价数据 → 可直接交给 Univer 预览/下载的展开成品。 */
export function buildQuotationPreviewSnapshot(
  quotation: QuotationRecord,
  t: (key: string) => string,
  templateSnapshot: Record<string, unknown>,
  lines?: QuotationLineRecord[],
  demandQuantityMap?: Map<string, number>,
): Record<string, unknown> {
  const data = buildQuotationTemplateData(quotation, t, lines, demandQuantityMap);
  const snapshot = expandSnapshot(templateSnapshot, data.lines, data) as Record<string, unknown>;
  const line = data.lines[0];
  setCellValue(snapshot, "G1", data.customer ? `TO:\n${data.customer.name}` : "TO:");
  setCellValue(snapshot, "G6", `No.${data.quotation.number}`);
  setCellValue(snapshot, "D10", line?.name ?? "");
  for (const address of ["D11", "D12", "D13", "D14", "D15", "D16", "D20"]) {
    setCellValue(snapshot, address, "");
  }
  setCellValue(snapshot, "D17", line ? String(line.quantity) : "");
  setCellValue(snapshot, "D18", data.quotation.notes);
  setCellValue(snapshot, "D19", `¥${(line?.price ?? 0).toFixed(2)}`);
  return snapshot;
}

/** 用默认模板展开当前报价数据并触发浏览器下载 xlsx。 */
export async function downloadQuotationExcel(
  quotation: QuotationRecord,
  t: (key: string) => string,
  lines?: QuotationLineRecord[],
  demandQuantityMap?: Map<string, number>,
): Promise<void> {
  const snapshot = buildQuotationPreviewSnapshot(quotation, t, quotationTemplate, lines, demandQuantityMap);
  await downloadUniverSnapshot(snapshot, `${quotation.number || "quotation"}.xlsx`);
}
