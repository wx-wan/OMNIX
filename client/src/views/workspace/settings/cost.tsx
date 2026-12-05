import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { SettingsLayout } from "./index";
import { useCostModel, updateCostModel } from "@/api/settings/use-cost-model";
import type { CostModel, CostTiers } from "@/api/quotations/calculation";

const num = (value: string) => (value.trim() === "" ? 0 : Number(value));

// —— 成本项标识：点击公式里的蓝色符号后，定位要编辑的 costModel 字段 ——
type TierField =
  | "rawTiers" | "pullTiers" | "trimTiers" | "sprayEdgeTiers"
  | "sprayClipTiers" | "scatterTiers" | "padPrintTiers";
type VinylScalar = "rawHardAdd" | "oilCoefficient" | "yield" | "uvPrice" | "uvAreaDefault" | "asmRate";
type OverheadField = "mgmtRate" | "wasteRate" | "taxRate" | "margin" | "commissionRate" | "usdMinRate" | "usdMaxRate";

type CostTarget =
  | { kind: "tier"; group: "vinyl"; field: TierField }
  | { kind: "tier"; group: "injection"; field: "weightCoeff" }
  | { kind: "scalar"; field: VinylScalar }
  | { kind: "overhead"; field: OverheadField }
  | { kind: "record"; field: "machineRate" | "modeCoef" | "difficulty" }
  | { kind: "materials" };

type TierFallback = "rawFallback" | "pullFallback" | "trimFallback" | "sprayEdgeFallback" | "sprayClipFallback" | "scatterFallback" | "padPrintFallback";
const TIER_FALLBACK: Record<TierField, TierFallback> = {
  rawTiers: "rawFallback",
  pullTiers: "pullFallback",
  trimTiers: "trimFallback",
  sprayEdgeTiers: "sprayEdgeFallback",
  sprayClipTiers: "sprayClipFallback",
  scatterTiers: "scatterFallback",
  padPrintTiers: "padPrintFallback",
};

const vinylTier = (field: TierField): CostTarget => ({ kind: "tier", group: "vinyl", field });
const injectionTier = (): CostTarget => ({ kind: "tier", group: "injection", field: "weightCoeff" });
const vinylScalar = (field: VinylScalar): CostTarget => ({ kind: "scalar", field });
const overhead = (field: OverheadField): CostTarget => ({ kind: "overhead", field });
const record = (field: "machineRate" | "modeCoef" | "difficulty"): CostTarget => ({ kind: "record", field });
const materials: CostTarget = { kind: "materials" };

// —— 数学排版：中文标识 + tag/chip 形式 ——

/** 数学符号（tag）：成本项可点击（蓝）、变量灰显。 */
function M({
  v,
  onClick,
  title,
  className,
}: {
  v: string;
  onClick?: () => void;
  title?: string;
  className?: string;
}) {
  const tag = "inline-flex items-center rounded-md px-1.5 py-0.5 text-[13px] leading-none";
  if (onClick) {
    return (
      <button type="button" title={title} onClick={onClick} className={cn(tag, "cursor-pointer transition-colors", className)}>
        {v}
      </button>
    );
  }
  return (
    <span title={title} className={cn(tag, className)}>
      {v}
    </span>
  );
}

/** 分数（分子 / 分母）。 */
function Frac({ num, den }: { num: ReactNode; den: ReactNode }) {
  return (
    <span className="mx-1 inline-flex flex-col items-center align-middle leading-none">
      <span className="px-1 pb-0.5">{num}</span>
      <span className="h-px w-full bg-current" />
      <span className="px-1 pt-0.5">{den}</span>
    </span>
  );
}

/** 求和符号（上下限）。 */
function Sigma({ upper, lower }: { upper?: ReactNode; lower?: ReactNode }) {
  return (
    <span className="mx-0.5 inline-flex flex-col items-center align-middle leading-none">
      <span className="text-[11px]">{upper}</span>
      <span className="text-[22px] leading-none">∑</span>
      <span className="text-[11px]">{lower}</span>
    </span>
  );
}

/** 公式上下文：提供 node/cost/var 三种符号构造器。 */
function useMath(onEdit: (target: CostTarget, label: string) => void) {
  const { t } = useTranslation();
  const node = (v: string) => <M v={v} className="bg-muted/50 text-foreground" />;
  const costSym = (v: string, target: CostTarget, label: string) => (
    <M v={v} title={t(label)} onClick={() => onEdit(target, label)} className="bg-sky-100 text-sky-700 hover:bg-sky-200" />
  );
  const varSym = (v: string) => <M v={v} className="bg-muted text-muted-foreground" />;
  const op = (v: string) => <span className="text-muted-foreground">{v}</span>;
  return { node, costSym, varSym, op };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-border py-3.5 last:border-b-0">
      <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h4>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

/** 搪胶成本模型（数学公式）。 */
function VinylFormula({ onEdit }: { onEdit: (target: CostTarget, label: string) => void }) {
  const { node, costSym, varSym, op } = useMath(onEdit);
  return (
    <div className="text-[14px] leading-7">
      <Section title="报价">
        <div>
          {node("含税价")} {op("=")} {node("不含税价")} {op("× ( 1 +")} {costSym("税率", overhead("taxRate"), "Tax rate")} {op(")")}
        </div>
        <div>
          {node("提成")} {op("=")} {node("订单毛利")} {op("×")} {costSym("提成比例", overhead("commissionRate"), "Commission rate")}
        </div>
        <div>
          {node("不含税价")} {op("=")} <Frac num={node("总成本")} den={<><span>1</span> {op("−")} {costSym("毛利率", overhead("margin"), "Margin")}</>} />
        </div>
        <div className="pl-4">
          {op("美元价 =")} <Frac num={node("含税价")} den={<>{costSym("汇率下限", overhead("usdMinRate"), "USD min rate")} {op("·")} {costSym("汇率上限", overhead("usdMaxRate"), "USD max rate")}</>} />
        </div>
      </Section>

      <Section title="总成本">
        <div>
          {node("总成本")} {op("=")} {node("商品成本")} {op("+")} {varSym("运费")} {op("+")} {node("管理费")} {op("+")} {node("损耗")} {op("+")} {varSym("其他费用")}
        </div>
        <div className="pl-4">
          {node("管理费")} {op("=")} {node("商品成本")} {op("×")} {costSym("管理费率", overhead("mgmtRate"), "Management rate")}
        </div>
        <div className="pl-4">
          {node("损耗")} {op("=")} {node("商品成本")} {op("×")} {costSym("损耗率", overhead("wasteRate"), "Wastage rate")}
        </div>
      </Section>

      <Section title="商品成本">
        <div>
          {node("商品成本")} {op("=")} {node("原料成本")} {op("+")} {node("工序成本")} {op("+")} {node("辅材成本")}
        </div>
      </Section>

      <Section title="原料成本">
        <div>
          {node("原料成本")} {op("=")} {varSym("重量")} {op("×")} {costSym("原料单价", vinylTier("rawTiers"), "Raw material tiers")}
        </div>
        <div className="pl-4">
          {costSym("原料单价", vinylTier("rawTiers"), "Raw material tiers")} {op("=")} {costSym("原料单价(按重量)", vinylTier("rawTiers"), "Raw material tiers")} {op("+")} {costSym("硬料加价", vinylScalar("rawHardAdd"), "Raw hard add")}
        </div>
      </Section>

      <Section title="工序成本">
        <div>
          {node("工序成本")} {op("=")} {costSym("难度系数", record("difficulty"), "Difficulty coefficient")} {op("×")} <Sigma upper="工序" lower="工序" /> {costSym("工序单价", vinylTier("pullTiers"), "Pull tiers")} {op("×")} {varSym("次数")}
        </div>
        <div className="pl-4">
          {op("拉胶 =")} {costSym("拉胶单价", vinylTier("pullTiers"), "Pull tiers")} {op("×")} {varSym("拉胶次数")}
        </div>
        <div className="pl-4">
          {op("削边 =")} {costSym("削边单价", vinylTier("trimTiers"), "Trim tiers")} {op("×")} {varSym("削边次数")}
        </div>
        <div className="pl-4">
          {node("喷涂成本")} {op("= (")} {costSym("喷边单价", vinylTier("sprayEdgeTiers"), "Spray edge tiers")} {op("×")} {varSym("边模数")} {op("+")} {costSym("夹模单价", vinylTier("sprayClipTiers"), "Spray clip tiers")} {op("×")} {varSym("夹模数")} {op("+")} {costSym("移印单价", vinylTier("padPrintTiers"), "Pad print tiers")} {op("×")} {varSym("移印数")} {op("+")} {costSym("散点单价", vinylTier("scatterTiers"), "Scatter tiers")} {op("×")} {varSym("散点数")} {op(") ×")} <Frac num={costSym("油系数", vinylScalar("oilCoefficient"), "Oil coefficient")} den={costSym("良率", vinylScalar("yield"), "Yield")} />
        </div>
        <div className="pl-4">
          {op("UV =")} {costSym("UV单价", vinylScalar("uvPrice"), "UV unit price")} {op("×")} {varSym("UV面积")}
        </div>
        <div className="pl-4">
          {op("组装 =")} {costSym("组装单价", vinylScalar("asmRate"), "Assembly rate")} {op("×")} {varSym("组装数")}
        </div>
      </Section>

      <Section title="辅材成本">
        <div>
          {node("辅材成本")} {op("=")} <Sigma upper="7" lower="1" /> {varSym("包装费")}
        </div>
      </Section>
    </div>
  );
}

/** 注塑成本模型（数学公式）。 */
function InjectionFormula({ onEdit }: { onEdit: (target: CostTarget, label: string) => void }) {
  const { node, costSym, varSym, op } = useMath(onEdit);
  return (
    <div className="text-[14px] leading-7">
      <Section title="报价">
        <div>
          {node("含税价")} {op("=")} {node("不含税价")} {op("× ( 1 +")} {costSym("税率", overhead("taxRate"), "Tax rate")} {op(")")}
        </div>
        <div>
          {node("提成")} {op("=")} {node("订单毛利")} {op("×")} {costSym("提成比例", overhead("commissionRate"), "Commission rate")}
        </div>
        <div>
          {node("不含税价")} {op("=")} <Frac num={node("总成本")} den={<><span>1</span> {op("−")} {costSym("毛利率", overhead("margin"), "Margin")}</>} />
        </div>
        <div className="pl-4">
          {op("美元价 =")} <Frac num={node("含税价")} den={<>{costSym("汇率下限", overhead("usdMinRate"), "USD min rate")} {op("·")} {costSym("汇率上限", overhead("usdMaxRate"), "USD max rate")}</>} />
        </div>
      </Section>

      <Section title="总成本">
        <div>
          {node("总成本")} {op("=")} {node("商品成本")} {op("+")} {varSym("运费")} {op("+")} {node("管理费")} {op("+")} {node("损耗")} {op("+")} {varSym("其他费用")}
        </div>
        <div className="pl-4">
          {node("管理费")} {op("=")} {node("商品成本")} {op("×")} {costSym("管理费率", overhead("mgmtRate"), "Management rate")}
        </div>
        <div className="pl-4">
          {node("损耗")} {op("=")} {node("商品成本")} {op("×")} {costSym("损耗率", overhead("wasteRate"), "Wastage rate")}
        </div>
      </Section>

      <Section title="商品成本">
        <div>
          {node("商品成本")} {op("=")} {node("原料成本")} {op("+")} {node("机台成本")} {op("+")} {node("工序成本")} {op("+")} {node("辅材成本")}
        </div>
      </Section>

      <Section title="原料成本">
        <div>
          {node("原料成本")} {op("=")} {varSym("重量")} {op("×")} {costSym("材料基价", materials, "Material base price")}
        </div>
        <div className="pl-4">
          {costSym("材料基价", materials, "Material base price")} {op("=")} <Frac num={costSym("材料基价", materials, "Material base price")} den={costSym("克重系数", injectionTier(), "Weight coefficient")} />
        </div>
      </Section>

      <Section title="机型成本">
        <div>
          {node("机台成本")} {op("=")} {costSym("机型工价", record("machineRate"), "Machine rate")} {op("×")} <Frac num={costSym("模式系数", record("modeCoef"), "Production mode coefficient")} den={node("日产能")} />
        </div>
        <div className="pl-4">
          {node("日产能")} {op("=")} <Frac num={<><span>22</span> {op("×")} <span>3600</span> {op("×")} {varSym("模穴数")}</>} den={varSym("周期")} />
        </div>
      </Section>

      <Section title="工序成本">
        <div>
          {node("工序成本")} {op("=")} {costSym("难度系数", record("difficulty"), "Difficulty coefficient")} {op("× (")} {node("喷涂成本")} {op("+")} {costSym("UV单价", vinylScalar("uvPrice"), "UV unit price")} {op("×")} {varSym("UV面积")} {op("+")} {costSym("组装单价", vinylScalar("asmRate"), "Assembly rate")} {op("×")} {varSym("组装数")} {op(")")}
        </div>
        <div className="pl-4">
          {node("喷涂成本")} {op("= (")} {costSym("喷边单价", vinylTier("sprayEdgeTiers"), "Spray edge tiers")} {op("×")} {varSym("边模数")} {op("+")} {costSym("夹模单价", vinylTier("sprayClipTiers"), "Spray clip tiers")} {op("×")} {varSym("夹模数")} {op("+")} {costSym("移印单价", vinylTier("padPrintTiers"), "Pad print tiers")} {op("×")} {varSym("移印数")} {op("+")} {costSym("散点单价", vinylTier("scatterTiers"), "Scatter tiers")} {op("×")} {varSym("散点数")} {op(") ×")} <Frac num={costSym("油系数", vinylScalar("oilCoefficient"), "Oil coefficient")} den={costSym("良率", vinylScalar("yield"), "Yield")} />
        </div>
      </Section>

      <Section title="辅材成本">
        <div>
          {node("辅材成本")} {op("=")} <Sigma upper="7" lower="1" /> {varSym("包装费")}
        </div>
      </Section>
    </div>
  );
}

/** 分档表编辑。 */
function TierEditor({
  label,
  tiers,
  fallback,
  onTiers,
  onFallback,
}: {
  label: string;
  tiers: CostTiers;
  fallback: number;
  onTiers: (tiers: CostTiers) => void;
  onFallback: (value: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <Button type="button" variant="outline" size="sm" onClick={() => onTiers([...tiers, [0, 0]])}>
          <Plus className="size-4" /> {t("Add tier")}
        </Button>
      </div>
      <div className="space-y-1.5">
        {tiers.map(([limit, rate], index) => (
          <div key={index} className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">≤</span>
            <Input aria-label={`${label} ${t("Upper limit")}`} type="number" value={limit} onChange={(event) => onTiers(tiers.map((tier, i) => (i === index ? [num(event.target.value), tier[1]] : tier)) as CostTiers)} className="w-20" />
            <span className="text-xs text-muted-foreground">g →</span>
            <Input aria-label={`${label} ${t("Unit price")}`} type="number" step="any" value={rate} onChange={(event) => onTiers(tiers.map((tier, i) => (i === index ? [tier[0], num(event.target.value)] : tier)) as CostTiers)} className="w-24" />
            <Button type="button" variant="ghost" size="icon" aria-label={t("Remove")} onClick={() => onTiers(tiers.filter((_, i) => i !== index))}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">{t("Fallback")}</span>
        <Input aria-label={`${label} ${t("Fallback")}`} type="number" step="any" value={fallback} onChange={(event) => onFallback(num(event.target.value))} className="w-24" />
      </div>
    </div>
  );
}

/** 键值表编辑（机型工价 / 模式系数 / 难易系数）。 */
function KeyValueEditor({
  values,
  labels,
  onValues,
}: {
  values: Record<string, number>;
  labels: Record<string, string>;
  onValues: (values: Record<string, number>) => void;
}) {
  return (
    <div className="space-y-1.5">
      {Object.entries(values).map(([key, value]) => (
        <div key={key} className="flex items-center gap-2">
          <span className="w-32 text-xs text-muted-foreground">{labels[key] ?? key}</span>
          <Input aria-label={labels[key] ?? key} type="number" step="any" value={value} onChange={(event) => onValues({ ...values, [key]: num(event.target.value) })} className="w-24" />
        </div>
      ))}
    </div>
  );
}

/** 成本项编辑面板：根据 target 渲染对应编辑器并回写 draft。 */
function CostEditPanel({
  target,
  label,
  draft,
  setDraft,
}: {
  target: CostTarget;
  label: string;
  draft: CostModel;
  setDraft: Dispatch<SetStateAction<CostModel>>;
}) {
  const { t } = useTranslation();

  if (target.kind === "tier") {
    const tiers = target.group === "vinyl" ? draft.vinyl[target.field] : draft.injection.weightCoeff;
    const fallback = target.group === "vinyl" ? draft.vinyl[TIER_FALLBACK[target.field]] : draft.injection.weightCoeffFallback;
    return (
      <TierEditor
        label={t(label)}
        tiers={tiers}
        fallback={fallback}
        onTiers={(next) => (target.group === "vinyl" ? setDraft((d) => ({ ...d, vinyl: { ...d.vinyl, [target.field]: next } })) : setDraft((d) => ({ ...d, injection: { ...d.injection, weightCoeff: next } })))}
        onFallback={(next) => (target.group === "vinyl" ? setDraft((d) => ({ ...d, vinyl: { ...d.vinyl, [TIER_FALLBACK[target.field]]: next } })) : setDraft((d) => ({ ...d, injection: { ...d.injection, weightCoeffFallback: next } })))}
      />
    );
  }

  if (target.kind === "scalar") {
    return (
      <div className="flex items-center gap-2">
        <span className="w-32 text-xs text-muted-foreground">{t(label)}</span>
        <Input aria-label={t(label)} type="number" step="any" value={draft.vinyl[target.field]} onChange={(event) => setDraft((d) => ({ ...d, vinyl: { ...d.vinyl, [target.field]: num(event.target.value) } }))} className="w-24" />
      </div>
    );
  }

  if (target.kind === "overhead") {
    return (
      <div className="flex items-center gap-2">
        <span className="w-32 text-xs text-muted-foreground">{t(label)}</span>
        <Input aria-label={t(label)} type="number" step="any" value={draft.overhead[target.field]} onChange={(event) => setDraft((d) => ({ ...d, overhead: { ...d.overhead, [target.field]: num(event.target.value) } }))} className="w-24" />
      </div>
    );
  }

  if (target.kind === "record") {
    if (target.field === "machineRate") {
      return (
        <KeyValueEditor
          values={draft.injection.machineRate}
          labels={{ "330T": "330T", "260T": "260T", "230T": "230T", "160T": "160T", "120T": "120T" }}
          onValues={(machineRate) => setDraft((d) => ({ ...d, injection: { ...d.injection, machineRate } }))}
        />
      );
    }
    if (target.field === "modeCoef") {
      return (
        <KeyValueEditor
          values={draft.injection.modeCoef}
          labels={{ auto: t("Automatic"), semi: t("Semi-automatic") }}
          onValues={(modeCoef) => setDraft((d) => ({ ...d, injection: { ...d.injection, modeCoef } }))}
        />
      );
    }
    return (
      <KeyValueEditor
        values={draft.difficulty}
        labels={{ big_order: t("Big order"), simple: t("Simple"), complex: t("Complex"), super_complex: t("Super complex") }}
        onValues={(difficulty) => setDraft((d) => ({ ...d, difficulty }))}
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
      {Object.entries(draft.injection.materialBase).map(([code, price]) => (
        <div key={code} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{code}</span>
          <Input aria-label={code} type="number" step="any" value={price} onChange={(event) => setDraft((d) => ({ ...d, injection: { ...d.injection, materialBase: { ...d.injection.materialBase, [code]: num(event.target.value) } } }))} className="w-20" />
        </div>
      ))}
    </div>
  );
}

/** /settings/cost — 成本导航：数学模型公式展示，蓝色符号点击编辑成本档位，灰色为核算变量。 */
export default function SettingsCost() {
  const { t } = useTranslation();
  const { costModel } = useCostModel();
  const [draft, setDraft] = useState<CostModel>(costModel);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<{ target: CostTarget; label: string } | null>(null);

  useEffect(() => setDraft(costModel), [costModel]);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updateCostModel(draft);
      toast.success(t("Saved successfully"));
    } catch {
      toast.error(t("Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsLayout>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">{t("Cost maintenance")}</h2>
            <p className="text-sm text-muted-foreground">{t("Manage your workspace")}</p>
          </div>
          <ButtonSaveDemo onClick={save} loading={saving}>
            {t("Save")}
          </ButtonSaveDemo>
        </div>

        <Tabs defaultValue="vinyl" className="flex-col">
          <TabsList className="rounded-xl bg-muted p-1">
            <TabsTrigger value="vinyl">{t("Vinyl")}</TabsTrigger>
            <TabsTrigger value="injection">{t("Injection")}</TabsTrigger>
          </TabsList>

          <TabsContent value="vinyl" className="mt-3 rounded-xl border border-border bg-card px-5 py-4">
            <div className="mb-3 flex items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-sky-100 ring-1 ring-sky-300" />
                {t("Cost maintenance")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-muted" />
                {t("Variable")}
              </span>
            </div>
            <VinylFormula onEdit={(target, label) => setEditing({ target, label })} />
          </TabsContent>

          <TabsContent value="injection" className="mt-3 rounded-xl border border-border bg-card px-5 py-4">
            <div className="mb-3 flex items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-sky-100 ring-1 ring-sky-300" />
                {t("Cost maintenance")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-muted" />
                {t("Variable")}
              </span>
            </div>
            <InjectionFormula onEdit={(target, label) => setEditing({ target, label })} />
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? t(editing.label) : ""}</DialogTitle>
          </DialogHeader>
          {editing ? <CostEditPanel target={editing.target} label={editing.label} draft={draft} setDraft={setDraft} /> : null}
        </DialogContent>
      </Dialog>
    </SettingsLayout>
  );
}
