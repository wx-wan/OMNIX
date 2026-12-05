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

/** 三栏成本里的自由明细行：名称 + 数量 + 单价，金额 = 数量 × 单价。 */
export type QuotationCostLine = {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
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
  /** 三栏自由新增行：第一栏「原料+工序」、第二栏「辅料」、第三栏「其他」。 */
  extraMaterialLines: QuotationCostLine[];
  extraAuxiliaryLines: QuotationCostLine[];
  extraOtherLines: QuotationCostLine[];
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

/** 右侧「产品核价总结」的输入与推导结果（按当前需求聚合）。 */
export type QuotationSummary = {
  totalCost: number;
  margin: number;
  taxRate: number;
  usdMinRate: number;
  usdMaxRate: number;
  quantity: number;
  contractPrice: number;
  commissionRate: number;
  grossProfit: number;
  exTaxPrice: number;
  taxIncludedPrice: number;
  usdMinPrice: number;
  usdMaxPrice: number;
  salesAmount: number;
  orderGrossProfit: number;
  commission: number;
};

const num = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** 金额统一四舍五入到两位小数；单价/系数保留原值，避免提前丢失精度。 */
export const round2 = (value: number) =>
  Number.isFinite(value) ? Math.round((value + Number.EPSILON) * 100) / 100 : 0;

const materialTier = (weight: number, tiers: Array<[number, number]>, fallback: number) => {
  for (const [limit, rate] of tiers) if (weight <= limit) return rate;
  return fallback;
};

/** 克重分档：`[克重上限, 单价]`，越界用 fallback。 */
export type CostTiers = Array<[number, number]>;

/** 成本模型：全部「成本项」常量，设置页「成本维护」可读写，核算页据此自动带入。 */
export interface CostModel {
  vinyl: {
    rawTiers: CostTiers;
    rawFallback: number;
    rawHardAdd: number;
    pullTiers: CostTiers;
    pullFallback: number;
    trimTiers: CostTiers;
    trimFallback: number;
    sprayEdgeTiers: CostTiers;
    sprayEdgeFallback: number;
    sprayClipTiers: CostTiers;
    sprayClipFallback: number;
    scatterTiers: CostTiers;
    scatterFallback: number;
    padPrintTiers: CostTiers;
    padPrintFallback: number;
    oilCoefficient: number;
    /** 喷漆良率（公式里的 /0.9）。 */
    yield: number;
    uvPrice: number;
    uvAreaDefault: number;
    asmRate: number;
  };
  injection: {
    materialBase: Record<string, number>;
    weightCoeff: CostTiers;
    weightCoeffFallback: number;
    machineRate: Record<string, number>;
    modeCoef: Record<string, number>;
  };
  difficulty: Record<string, number>;
  overhead: {
    mgmtRate: number;
    wasteRate: number;
    taxRate: number;
    margin: number;
    commissionRate: number;
    usdMinRate: number;
    usdMaxRate: number;
  };
}

/** 前端兜底成本模型，与后端 DEFAULT_COST_MODEL 一致；后端可达时以「成本维护」为准。 */
export const DEFAULT_COST_MODEL: CostModel = {
  vinyl: {
    rawTiers: [[30, 0.025], [50, 0.022], [80, 0.016], [100, 0.015], [120, 0.014]],
    rawFallback: 0.012,
    rawHardAdd: 0.003,
    pullTiers: [[30, 0.11], [50, 0.12], [80, 0.15], [100, 0.2], [120, 0.22], [150, 0.3]],
    pullFallback: 0.35,
    trimTiers: [[30, 0.03], [50, 0.04], [80, 0.04], [100, 0.06], [120, 0.08], [150, 0.08]],
    trimFallback: 0.08,
    sprayEdgeTiers: [[30, 0.05], [50, 0.06], [80, 0.08], [100, 0.09], [120, 0.1], [150, 0.12]],
    sprayEdgeFallback: 0.14,
    sprayClipTiers: [[30, 0.09], [50, 0.1], [80, 0.12], [100, 0.15], [120, 0.2], [150, 0.25]],
    sprayClipFallback: 0.35,
    scatterTiers: [[30, 0.05], [50, 0.06], [80, 0.08], [100, 0.09], [120, 0.1], [150, 0.12]],
    scatterFallback: 0.14,
    padPrintTiers: [[30, 0.03], [50, 0.03], [80, 0.03], [100, 0.04], [120, 0.05]],
    padPrintFallback: 0.06,
    oilCoefficient: 1.13,
    yield: 0.9,
    uvPrice: 14,
    uvAreaDefault: 0.0049,
    asmRate: 0.12,
  },
  injection: {
    materialBase: {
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
    },
    weightCoeff: [[50, 0.85], [100, 0.9]],
    weightCoeffFallback: 0.93,
    machineRate: { "330T": 2000, "260T": 1800, "230T": 1500, "160T": 1100, "120T": 1000 },
    modeCoef: { auto: 1, semi: 1.2 },
  },
  difficulty: { big_order: 0.8, simple: 1, complex: 1.2, super_complex: 1.4 },
  overhead: { mgmtRate: 0.05, wasteRate: 0.02, taxRate: 0.1, margin: 0.25, commissionRate: 0.1, usdMinRate: 6.3, usdMaxRate: 6 },
};

/** 材料/颜色/硬度组合校验与展示：非法组合或 PVC-0 度返回「不适用」。
 *  仅用于合法性判定与「Material code」展示，不作为落库编码字段（组合码不落地、不单独维护）。 */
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

export const defaultQuotationValues = (model: CostModel = DEFAULT_COST_MODEL): QuotationFormValues => ({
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
    oilCoefficient: model.vinyl.oilCoefficient, uvUnitPrice: model.vinyl.uvPrice, uvArea: model.vinyl.uvAreaDefault,
    assembleRate: model.vinyl.asmRate, assembleCount: 0, difficulty: "simple",
  },
  packaging: { card: 0.05, blister: 0.1, colorBox: 0, bag: 0, labor: 0, carton: 0, other: 0 },
  overhead: { transport: 0.1, managementRate: model.overhead.mgmtRate, wastageRate: model.overhead.wasteRate, other: 0 },
  pricing: { margin: model.overhead.margin, taxRate: model.overhead.taxRate, usdMinRate: model.overhead.usdMinRate, usdMaxRate: model.overhead.usdMaxRate, quantity: 3000, contractPrice: 0, commissionRate: model.overhead.commissionRate },
  extraMaterialLines: [],
  extraAuxiliaryLines: [],
  extraOtherLines: [],
  notes: "",
});

/** 按录入值自动补齐由克重决定的单价；用户仍可手工覆盖。 */
export function autoFillWeightRates(values: QuotationFormValues, model: CostModel = DEFAULT_COST_MODEL): QuotationFormValues {
  const weight = num(values.weight);
  const p = values.processes;
  const v = model.vinyl;
  return {
    ...values,
    processes: {
      ...p,
      pullRate: materialTier(weight, v.pullTiers, v.pullFallback),
      trimRate: materialTier(weight, v.trimTiers, v.trimFallback),
      sprayEdgeRate: materialTier(weight, v.sprayEdgeTiers, v.sprayEdgeFallback),
      sprayClipRate: materialTier(weight, v.sprayClipTiers, v.sprayClipFallback),
      scatterRate: materialTier(weight, v.scatterTiers, v.scatterFallback),
      padPrintRate: materialTier(weight, v.padPrintTiers, v.padPrintFallback),
    },
  };
}

export function calculateQuotation(values: QuotationFormValues, model: CostModel = DEFAULT_COST_MODEL): QuotationCalculation {
  const weight = num(values.weight);
  const p = values.processes;
  const v = model.vinyl;
  const padPrintUnit = materialTier(weight, v.padPrintTiers, v.padPrintFallback);
  const padPrintRate = p.padPrintRate > 0 ? num(p.padPrintRate) : padPrintUnit;

  let materialUnit = 0;
  if (values.mode === "vinyl") {
    materialUnit = materialTier(weight, v.rawTiers, v.rawFallback) + (values.hardness === "硬" ? v.rawHardAdd : 0);
  } else {
    const code = injectionCode(values.material, values.color, values.shore);
    const coefficient = materialTier(weight, model.injection.weightCoeff, model.injection.weightCoeffFallback);
    materialUnit = (model.injection.materialBase[code] ?? 0) / coefficient;
  }
  const materialTotal = round2(weight * materialUnit);

  const sprayCost = round2(
    (num(p.sprayEdgeRate) * num(p.edgeMoldCount) +
      num(p.sprayClipRate) * num(p.clipMoldCount) +
      padPrintRate * num(p.padPrintCount) +
      num(p.scatterRate) * num(p.scatterCount)) *
    (num(p.oilCoefficient, v.oilCoefficient) / v.yield),
  );
  const uvCost = round2(num(p.uvUnitPrice) * num(p.uvArea));
  const assemblyCost = round2(num(p.assembleRate) * num(p.assembleCount));
  const difficulty = model.difficulty[p.difficulty] ?? 1;

  const machineHourlyRate = model.injection.machineRate[values.machine] ?? 0;
  const dailyCapacity =
    num(values.cycleSeconds) > 0 && num(values.cavities) > 0
      ? (22 * 3600 * num(values.cavities)) / num(values.cycleSeconds)
      : 0;
  const modeCoefficient = model.injection.modeCoef[values.workMode] ?? 1;
  const machineCostPerPiece = round2(dailyCapacity > 0 ? (machineHourlyRate * modeCoefficient) / dailyCapacity : 0);

  const processTotal = round2(
    values.mode === "vinyl"
      ? (num(p.pullRate) * num(p.pullCount) +
          num(p.trimRate) * num(p.trimCount) +
          sprayCost + uvCost + assemblyCost) * difficulty
      : (sprayCost + uvCost + assemblyCost) * difficulty,
  );

  const packagingTotal = round2(Object.values(values.packaging).reduce((sum, value) => sum + num(value), 0));
  const extraLineTotal = (lines: QuotationCostLine[]) =>
    round2(lines.reduce((sum, line) => sum + num(line.quantity) * num(line.unitPrice), 0));
  const extraMaterialTotal = extraLineTotal(values.extraMaterialLines);
  const extraAuxiliaryTotal = extraLineTotal(values.extraAuxiliaryLines);
  const extraOtherTotal = extraLineTotal(values.extraOtherLines);
  const goodsCost = round2(
    materialTotal + processTotal + packagingTotal +
    (values.mode === "injection" ? machineCostPerPiece : 0) +
    extraMaterialTotal + extraAuxiliaryTotal,
  );

  // 管理成本率与损耗率只取「成本维护」设置，不接受事项表单里的自定义值。
  const managementRate = num(model.overhead.mgmtRate);
  const wastageRate = num(model.overhead.wasteRate);
  const transport = round2(num(values.overhead.transport));
  const management = round2(goodsCost * managementRate);
  const wastage = round2(goodsCost * wastageRate);
  const otherOverhead = round2(num(values.overhead.other));
  const totalCost = round2(goodsCost + transport + management + wastage + otherOverhead + extraOtherTotal);

  const margin = num(values.pricing.margin);
  // 成本基准：不含税价 = 总成本 × (1 + 毛利率)，毛利率为成本加成率。
  const exTaxPrice = round2(totalCost * (1 + margin));
  const taxIncludedPrice = round2(exTaxPrice * (1 + num(values.pricing.taxRate)));
  const usdMinPrice = round2(num(values.pricing.usdMinRate) > 0 ? taxIncludedPrice / num(values.pricing.usdMinRate) : 0);
  const usdMaxPrice = round2(num(values.pricing.usdMaxRate) > 0 ? taxIncludedPrice / num(values.pricing.usdMaxRate) : 0);
  const contractPrice = num(values.pricing.contractPrice);
  const quantity = num(values.pricing.quantity);
  const grossProfit = round2(exTaxPrice - totalCost);
  const orderGrossProfit = round2((contractPrice - totalCost) * quantity);
  const commission = round2(orderGrossProfit * num(values.pricing.commissionRate));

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
