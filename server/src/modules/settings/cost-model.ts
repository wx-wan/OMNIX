/**
 * 价格核算数学模型（2027 价格核算表 v4.0）。
 * 数值口径来自《2027年价格核算表v4.0 移印成本跟随克重浮动.xlsx》，
 * 全部「成本项」收敛到本模型，供设置页「成本维护」读写；「变量项」由核算表单承载。
 *
 * 分档语义：`tiers` 为「克重上限 → 单价」升序，命中首个 `weight <= limit`，
 * 否则取 `fallback`（对应 Excel 的 `>上限` 分支，已消除 `>=150` 的重叠笔误）。
 */

/** 克重分档：`[克重上限, 单价]`，越界用 fallback。 */
export type CostTiers = Array<[number, number]>;

export interface VinylCostModel {
  /** 搪胶原料单价分档（元/g），硬胶另加 rawHardAdd。 */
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
}

export interface InjectionCostModel {
  /** 注塑原料基础价（元/g），键为「材料-颜色-硬度度」（与 Excel 单价表 A 列一致）。 */
  materialBase: Record<string, number>;
  /** 克重系数分档：≤50 → 0.85，≤100 → 0.90，>100 → fallback 0.93。 */
  weightCoeff: CostTiers;
  weightCoeffFallback: number;
  /** 机型工价（元/日），键为机型（330T/260T/230T/160T/120T）。 */
  machineRate: Record<string, number>;
  /** 生产模式系数，键为前端 workMode（auto/semi）。 */
  modeCoef: Record<string, number>;
  // 注塑的喷漆边/喷漆夹/散枪/移印分档、喷油系数、良率、UV、组装单价复用 vinyl 配置。
}

export interface CostModel {
  vinyl: VinylCostModel;
  injection: InjectionCostModel;
  /** 工序难易系数，键为前端 difficulty（big_order/simple/complex/super_complex）。 */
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
