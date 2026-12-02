/**
 * 2027 价格核算表规则引擎：
 * 数据口径来自《2027年价格核算表v4.0 移印成本跟随克重浮动.xlsx》。
 * 移印单价、搪胶原料/工序单价按克重分档；注塑原料按材料/颜色/硬度组合价 ÷ 克重系数。
 */

export type QuotationMode = "vinyl" | "injection";
export type QuotationDifficulty = "big_order" | "simple" | "complex" | "super_complex";
export type QuotationWorkMode = "auto" | "semi";

export type QuotationProcessInput = {
  pullRate: number;
  pullCount: number;
  trimRate: number;
  trimCount: number;
  sprayEdgeRate: number;
  edgeMoldCount: number;
  sprayClipRate: number;
  clipMoldCount: number;
  scatterRate: number;
  scatterCount: number;
  padPrintRate: number;
  padPrintCount: number;
  oilCoefficient: number;
  uvUnitPrice: number;
  uvArea: number;
  assembleRate: number;
  assembleCount: number;
  difficulty: QuotationDifficulty;
};

export type QuotationPackagingInput = {
  card: number;
  blister: number;
  colorBox: number;
  bag: number;
  labor: number;
  carton: number;
  other: number;
};

export type QuotationOverheadInput = {
  transport: number;
  managementRate: number;
  wastageRate: number;
  other: number;
};

export type QuotationPricingInput = {
  margin: number;
  taxRate: number;
  usdMinRate: number;
  usdMaxRate: number;
  quantity: number;
  contractPrice: number;
  commissionRate: number;
};

export type QuotationFormValues = {
  mode: QuotationMode;
  productName: string;
  customerId: string;
  weight: number;
  hardness: string;
  material: string;
  color: string;
  shore: string;
  machine: string;
  cycleSeconds: number;
  cavities: number;
  workMode: QuotationWorkMode;
  processes: QuotationProcessInput;
  packaging: QuotationPackagingInput;
  overhead: QuotationOverheadInput;
  pricing: QuotationPricingInput;
  notes: string;
};

export type QuotationCalculation = {
  productName: string;
  mode: QuotationMode;
  weight: number;
  materialUnit: number;
  materialTotal: number;
  padPrintUnit: number;
  machineHourlyRate: number;
  dailyCapacity: number;
  machineCostPerPiece: number;
  sprayCost: number;
  uvCost: number;
  assemblyCost: number;
  processTotal: number;
  packagingTotal: number;
  goodsCost: number;
  transport: number;
  management: number;
  wastage: number;
  otherOverhead: number;
  totalCost: number;
  exTaxPrice: number;
  taxIncludedPrice: number;
  usdMinPrice: number;
  usdMaxPrice: number;
  grossProfit: number;
  orderGrossProfit: number;
  commission: number;
  notes: string;
};

const num = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const materialTier = (weight: number, tiers: Array<[number, number]>, fallback: number) => {
  for (const [limit, rate] of tiers) if (weight <= limit) return rate;
  return fallback;
};

/** 搪胶原料单价：克重分档，硬胶 +0.003。 */
const VINYL_MATERIAL_TIERS: Array<[number, number]> = [
  [30, 0.025], [50, 0.022], [80, 0.016],
  [100, 0.015], [120, 0.014],
];

/** 搪胶拉胶 / 削边 / 喷漆边 / 喷漆夹 / 散枪单价：克重分档。 */
const VINYL_PROCESS_TIERS = {
  pull: [[30, 0.11], [50, 0.12], [80, 0.15], [100, 0.2], [120, 0.22], [150, 0.3]] as Array<[number, number]>,
  trim: [[30, 0.03], [50, 0.04], [80, 0.04], [100, 0.06], [120, 0.08], [150, 0.08]] as Array<[number, number]>,
  spray: [[30, 0.05], [50, 0.06], [80, 0.08], [100, 0.09], [120, 0.1], [150, 0.12]] as Array<[number, number]>,
  clip: [[30, 0.09], [50, 0.1], [80, 0.12], [100, 0.15], [120, 0.2], [150, 0.25]] as Array<[number, number]>,
};

/** 移印单价跟随克重浮动：搪胶 / 注塑共用。 */
const PAD_PRINT_TIERS: Array<[number, number]> = [
  [30, 0.03], [50, 0.03], [80, 0.03], [100, 0.04], [120, 0.05],
];

/** 注塑原料基础价（元/g），来自「注塑原料成本单价表」B 列。 */
export const INJECTION_MATERIAL_BASE: Record<string, number> = {
  "PP-透明-0度": 0.015, "PP-实色-0度": 0.011,
  "ABS-透明-0度": 0.016, "ABS-实色-0度": 0.013,
  "PS-透明-0度": 0.014, "PS-实色-0度": 0.01,
  "POM-透明-0度": 0.02, "POM-实色-0度": 0.016,
  "TPR-透明-0度": 0.016, "TPR-实色-0度": 0.013,
  "TPR-透明-10度": 0.015, "TPR-实色-10度": 0.013,
  "TPR-透明-20度": 0.015, "TPR-实色-20度": 0.013,
  "TPR-透明-30度": 0.015, "TPR-实色-30度": 0.013,
  "TPR-透明-35度": 0.015, "TPR-实色-35度": 0.013,
  "TPR-透明-40度": 0.017, "TPR-实色-40度": 0.015,
  "TPR-透明-50度": 0.017, "TPR-实色-50度": 0.015,
  "TPR-透明-60度": 0.017, "TPR-实色-60度": 0.015,
  "TPR-透明-70度": 0.018, "TPR-实色-70度": 0.016,
  "TPR-透明-80度": 0.018, "TPR-实色-80度": 0.016,
  "TPR-透明-90度": 0.018, "TPR-实色-90度": 0.016,
  "PVC-透明-10度": 0.013, "PVC-实色-10度": 0.01,
  "PVC-透明-20度": 0.013, "PVC-实色-20度": 0.01,
  "PVC-透明-30度": 0.013, "PVC-实色-30度": 0.01,
  "PVC-透明-35度": 0.013, "PVC-实色-35度": 0.01,
  "PVC-透明-40度": 0.013, "PVC-实色-40度": 0.01,
  "PVC-透明-50度": 0.013, "PVC-实色-50度": 0.01,
  "PVC-透明-60度": 0.013, "PVC-实色-60度": 0.01,
  "PVC-透明-70度": 0.015, "PVC-实色-70度": 0.012,
  "PVC-透明-80度": 0.015, "PVC-实色-80度": 0.012,
  "PVC-透明-90度": 0.015, "PVC-实色-90度": 0.012,
};

const INJECTION_WEIGHT_COEFFICIENT: Array<[number, number]> = [[50, 0.85], [100, 0.9]];
const MACHINE_HOURLY_RATE: Record<string, number> = {
  "330T": 2000, "260T": 1800, "230T": 1500, "160T": 1100, "120T": 1000,
};
const DIFFICULTY_COEFFICIENT: Record<QuotationDifficulty, number> = {
  big_order: 0.8, simple: 1, complex: 1.2, super_complex: 1.4,
};

/** 复刻注塑表 J 列 LET 公式：非法材料/颜色/硬度或 PVC-0 度一律「不适用」。 */
export const injectionCode = (material: string, color: string, shore: string) => {
  const allowedMaterials = ["PP", "ABS", "PS", "POM", "TPR", "PVC"];
  const allowedColors = ["透明", "实色"];
  const allowedTprShore = ["0", "10", "20", "30", "35", "40", "50", "60", "70", "80", "90"];
  const fixedZero = ["PP", "ABS", "PS", "POM"];
  if (!allowedMaterials.includes(material) || !allowedColors.includes(color)) return "不适用";
  if (fixedZero.includes(material) && shore !== "0") return "不适用";
  if (material === "PVC" && shore === "0") return "不适用";
  if (material === "TPR" && !allowedTprShore.includes(shore)) return "不适用";
  if (!["0", "10", "20", "30", "35", "40", "50", "60", "70", "80", "90"].includes(shore)) return "不适用";
  return `${material}-${color}-${shore}度`;
};

export const defaultQuotationValues = (): QuotationFormValues => ({
  mode: "vinyl",
  productName: "",
  customerId: "",
  weight: 0,
  hardness: "软",
  material: "PP",
  color: "实色",
  shore: "0",
  machine: "260T",
  cycleSeconds: 0,
  cavities: 0,
  workMode: "auto",
  processes: {
    pullRate: 0, pullCount: 0, trimRate: 0, trimCount: 0,
    sprayEdgeRate: 0, edgeMoldCount: 0, sprayClipRate: 0, clipMoldCount: 0,
    scatterRate: 0, scatterCount: 0, padPrintRate: 0, padPrintCount: 1,
    oilCoefficient: 1.13, uvUnitPrice: 14, uvArea: 0,
    assembleRate: 0.12, assembleCount: 0, difficulty: "simple",
  },
  packaging: { card: 0.05, blister: 0.1, colorBox: 0, bag: 0, labor: 0, carton: 0, other: 0 },
  overhead: { transport: 0.1, managementRate: 0.05, wastageRate: 0.02, other: 0 },
  pricing: { margin: 0.25, taxRate: 0.1, usdMinRate: 6.3, usdMaxRate: 6, quantity: 3000, contractPrice: 0, commissionRate: 0.1 },
  notes: "",
});

/** 按录入值自动补齐由克重决定的单价；用户仍可手工覆盖。 */
export function autoFillWeightRates(values: QuotationFormValues): QuotationFormValues {
  const weight = num(values.weight);
  const p = values.processes;
  const sprayRate = materialTier(weight, VINYL_PROCESS_TIERS.spray, 0.14);
  return {
    ...values,
    processes: {
      ...p,
      pullRate: materialTier(weight, VINYL_PROCESS_TIERS.pull, 0.35),
      trimRate: materialTier(weight, VINYL_PROCESS_TIERS.trim, 0.08),
      sprayEdgeRate: sprayRate,
      sprayClipRate: materialTier(weight, VINYL_PROCESS_TIERS.clip, 0.35),
      scatterRate: sprayRate,
      padPrintRate: materialTier(weight, PAD_PRINT_TIERS, 0.06),
    },
  };
}

export function calculateQuotation(values: QuotationFormValues): QuotationCalculation {
  const weight = num(values.weight);
  const p = values.processes;
  const padPrintUnit = materialTier(weight, PAD_PRINT_TIERS, 0.06);
  const padPrintRate = p.padPrintRate > 0 ? num(p.padPrintRate) : padPrintUnit;

  let materialUnit = 0;
  if (values.mode === "vinyl") {
    materialUnit = materialTier(weight, VINYL_MATERIAL_TIERS, 0.012) + (values.hardness === "硬" ? 0.003 : 0);
  } else {
    const code = injectionCode(values.material, values.color, values.shore);
    const coefficient = materialTier(weight, INJECTION_WEIGHT_COEFFICIENT, 0.93);
    materialUnit = (INJECTION_MATERIAL_BASE[code] ?? 0) / coefficient;
  }
  const materialTotal = weight * materialUnit;

  const sprayCost =
    (num(p.sprayEdgeRate) * num(p.edgeMoldCount) +
      num(p.sprayClipRate) * num(p.clipMoldCount) +
      padPrintRate * num(p.padPrintCount) +
      num(p.scatterRate) * num(p.scatterCount)) *
    (num(p.oilCoefficient, 1.13) / 0.9);
  const uvCost = num(p.uvUnitPrice) * num(p.uvArea);
  const assemblyCost = num(p.assembleRate) * num(p.assembleCount);
  const difficulty = DIFFICULTY_COEFFICIENT[p.difficulty] ?? 1;

  const machineHourlyRate = MACHINE_HOURLY_RATE[values.machine] ?? 0;
  const dailyCapacity =
    num(values.cycleSeconds) > 0 && num(values.cavities) > 0
      ? (22 * 3600 * num(values.cavities)) / num(values.cycleSeconds)
      : 0;
  const modeCoefficient = values.workMode === "semi" ? 1.2 : 1;
  const machineCostPerPiece = dailyCapacity > 0 ? (machineHourlyRate * modeCoefficient) / dailyCapacity : 0;

  const processTotal =
    values.mode === "vinyl"
      ? (num(p.pullRate) * num(p.pullCount) +
          num(p.trimRate) * num(p.trimCount) +
          sprayCost + uvCost + assemblyCost) * difficulty
      : (sprayCost + uvCost + assemblyCost) * difficulty;

  const packagingTotal = Object.values(values.packaging).reduce((sum, value) => sum + num(value), 0);
  const goodsCost =
    materialTotal + processTotal + packagingTotal +
    (values.mode === "injection" ? machineCostPerPiece : 0);

  const transport = num(values.overhead.transport);
  const management = goodsCost * num(values.overhead.managementRate);
  const wastage = goodsCost * num(values.overhead.wastageRate);
  const otherOverhead = num(values.overhead.other);
  const totalCost = goodsCost + transport + management + wastage + otherOverhead;

  const margin = num(values.pricing.margin);
  const exTaxPrice = margin < 1 ? totalCost / (1 - margin) : 0;
  const taxIncludedPrice = exTaxPrice * (1 + num(values.pricing.taxRate));
  const usdMinPrice = num(values.pricing.usdMinRate) > 0 ? taxIncludedPrice / num(values.pricing.usdMinRate) : 0;
  const usdMaxPrice = num(values.pricing.usdMaxRate) > 0 ? taxIncludedPrice / num(values.pricing.usdMaxRate) : 0;
  const contractPrice = num(values.pricing.contractPrice);
  const quantity = num(values.pricing.quantity);
  const grossProfit = exTaxPrice - totalCost;
  const orderGrossProfit = (contractPrice - totalCost) * quantity;
  const commission = orderGrossProfit * num(values.pricing.commissionRate);

  return {
    productName: values.productName,
    mode: values.mode,
    weight,
    materialUnit,
    materialTotal,
    padPrintUnit,
    machineHourlyRate,
    dailyCapacity,
    machineCostPerPiece,
    sprayCost,
    uvCost,
    assemblyCost,
    processTotal,
    packagingTotal,
    goodsCost,
    transport,
    management,
    wastage,
    otherOverhead,
    totalCost,
    exTaxPrice,
    taxIncludedPrice,
    usdMinPrice,
    usdMaxPrice,
    grossProfit,
    orderGrossProfit,
    commission,
    notes: values.notes,
  };
}
