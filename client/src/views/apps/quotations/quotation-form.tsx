"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import InputNumber, { formatCurrency, formatInputNumber } from "@/components/ui/input-number";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  autoFillWeightRates,
  injectionCode,
  type QuotationCalculation,
  type QuotationDifficulty,
  type QuotationFormValues,
  type QuotationMode,
  type QuotationWorkMode,
} from "@/api/quotations/calculation";
import { useCostModel } from "@/api/settings/use-cost-model";

const money = formatCurrency;

type NumberFieldProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  step?: number;
  min?: number;
  max?: number;
  precision?: number;
  thousands?: boolean;
  mode?: "decimal" | "percent";
  trimTrailingZeros?: boolean;
};

function NumberField({
  label,
  value,
  onChange,
  suffix,
  step,
  min,
  max,
  precision = 2,
  thousands,
  mode = "decimal",
  trimTrailingZeros,
}: NumberFieldProps) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <InputNumber
        value={value}
        onValueChange={onChange}
        step={step ?? (precision === 0 ? 1 : 10 ** -precision)}
        min={min}
        max={max}
        suffix={suffix}
        precision={precision}
        thousands={thousands}
        mode={mode}
        trimTrailingZeros={trimTrailingZeros}
      />
    </Field>
  );
}

type SemanticFieldProps = Omit<
  NumberFieldProps,
  "precision" | "thousands" | "mode" | "trimTrailingZeros" | "step"
>;

const MoneyField = (props: SemanticFieldProps) => (
  <NumberField {...props} precision={2} thousands step={0.01} />
);

const IntegerField = (props: SemanticFieldProps) => (
  <NumberField {...props} precision={0} thousands step={1} />
);

type DecimalFieldProps = Omit<
  NumberFieldProps,
  "mode" | "thousands" | "trimTrailingZeros"
> & { precision?: number; step?: number };

const DecimalField = ({ precision = 2, step = 0.01, ...props }: DecimalFieldProps) => (
  <NumberField {...props} precision={precision} step={step} trimTrailingZeros />
);

const PercentField = (props: SemanticFieldProps) => (
  <NumberField {...props} mode="percent" precision={1} step={0.01} trimTrailingZeros />
);

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select value={value} onValueChange={(next) => onChange(next ?? "")}>
        <SelectTrigger>
          <SelectValue>{options.find((option) => option.value === value)?.label ?? value}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function ResultRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-3 text-sm last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex flex-col items-end gap-0.5">
        <span className="font-medium tabular-nums">{value}</span>
        {hint ? <span className="text-[11px] text-muted-foreground">{hint}</span> : null}
      </span>
    </div>
  );
}

function Section({ title, children, singleColumn = false }: { title: string; children: ReactNode; singleColumn?: boolean }) {
  return (
    <section className="space-y-4 border-b border-border px-5 py-5 last:border-b-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className={singleColumn ? "flex flex-col gap-4" : "grid grid-cols-2 gap-4 md:grid-cols-3"}>{children}</div>
    </section>
  );
}

/**
 * 报价表单区：报价详情与「价格核算」事项详情共用同一份控件与核算结果。
 * `stacked` 为 true 时去掉 Tab，成本录入与核算结果上下并排直接展示（用于侧弹对照核算）。
 */
export function QuotationTabs({
  values,
  setValues,
  result,
  stacked = false,
}: {
  values: QuotationFormValues;
  setValues: Dispatch<SetStateAction<QuotationFormValues>>;
  result: QuotationCalculation;
  stacked?: boolean;
}) {
  const { t } = useTranslation();
  const { costModel } = useCostModel();
  const patch = (partial: Partial<QuotationFormValues>) =>
    setValues((prev) => ({ ...prev, ...partial }));
  const patchProcess = (partial: Partial<QuotationFormValues["processes"]>) =>
    setValues((prev) => ({ ...prev, processes: { ...prev.processes, ...partial } }));
  const patchPackaging = (partial: Partial<QuotationFormValues["packaging"]>) =>
    setValues((prev) => ({ ...prev, packaging: { ...prev.packaging, ...partial } }));
  const patchOverhead = (partial: Partial<QuotationFormValues["overhead"]>) =>
    setValues((prev) => ({ ...prev, overhead: { ...prev.overhead, ...partial } }));
  const patchPricing = (partial: Partial<QuotationFormValues["pricing"]>) =>
    setValues((prev) => ({ ...prev, pricing: { ...prev.pricing, ...partial } }));

  const modeOptions = [
    { value: "vinyl", label: t("Vinyl") },
    { value: "injection", label: t("Injection") },
  ];
  const difficultyOptions = [
    { value: "big_order", label: t("Big order") },
    { value: "simple", label: t("Simple") },
    { value: "complex", label: t("Complex") },
    { value: "super_complex", label: t("Super complex") },
  ];
  const materialCode = injectionCode(values.material, values.color, values.shore);

  const renderInputs = (singleColumn: boolean) => (
    <>
      <Section singleColumn={singleColumn} title={t("Basic information")}>
        <Field>
          <FieldLabel>{t("Product name")}</FieldLabel>
          <Input value={values.productName} onChange={(event) => patch({ productName: event.target.value })} />
        </Field>
        <SelectField
          label={t("Process mode")}
          value={values.mode}
          onChange={(mode) => patch({ mode: mode as QuotationMode })}
          options={modeOptions}
        />
        <DecimalField
          label={t("Weight")}
          value={values.weight}
          onChange={(weight) => setValues((prev) => autoFillWeightRates({ ...prev, weight }, costModel))}
          suffix="g"
        />
        {values.mode === "vinyl" ? (
          <SelectField
            label={t("Hardness")}
            value={values.hardness}
            onChange={(hardness) => patch({ hardness })}
            options={[{ value: "软", label: t("Soft") }, { value: "硬", label: t("Hard") }]}
          />
        ) : (
          <>
            <SelectField
              label={t("Material")}
              value={values.material}
              onChange={(material) => patch({ material })}
              options={["PP", "ABS", "PS", "POM", "TPR", "PVC"].map((value) => ({ value, label: value }))}
            />
            <SelectField
              label={t("Color")}
              value={values.color}
              onChange={(color) => patch({ color })}
              options={[{ value: "实色", label: t("Solid") }, { value: "透明", label: t("Transparent") }]}
            />
            <SelectField
              label={t("Shore")}
              value={values.shore}
              onChange={(shore) => patch({ shore })}
              options={["0", "10", "20", "30", "35", "40", "50", "60", "70", "80", "90"].map((value) => ({ value, label: `${value}°` }))}
            />
            <Field>
              <FieldLabel>{t("Material code")}</FieldLabel>
              <Input readOnly value={materialCode === "不适用" ? t("Not applicable") : materialCode} />
            </Field>
            <SelectField
              label={t("Machine")}
              value={values.machine}
              onChange={(machine) => patch({ machine })}
              options={["120T", "160T", "230T", "260T", "330T"].map((value) => ({ value, label: value }))}
            />
            <IntegerField label={t("Cycle")} value={values.cycleSeconds} onChange={(cycleSeconds) => patch({ cycleSeconds })} suffix="s" min={0} />
            <IntegerField label={t("Cavities")} value={values.cavities} onChange={(cavities) => patch({ cavities })} />
            <SelectField
              label={t("Production mode")}
              value={values.workMode}
              onChange={(workMode) => patch({ workMode: workMode as QuotationWorkMode })}
              options={[{ value: "auto", label: t("Automatic") }, { value: "semi", label: t("Semi-automatic") }]}
            />
          </>
        )}
      </Section>

      <Section singleColumn={singleColumn} title={t("Process costs")}>
        {values.mode === "vinyl" ? (
          <>
            <IntegerField label={t("Pull count")} value={values.processes.pullCount} onChange={(v) => patchProcess({ pullCount: v })} />
            <IntegerField label={t("Trim count")} value={values.processes.trimCount} onChange={(v) => patchProcess({ trimCount: v })} />
          </>
        ) : null}
        <IntegerField label={t("Edge mold count")} value={values.processes.edgeMoldCount} onChange={(v) => patchProcess({ edgeMoldCount: v })} />
        <IntegerField label={t("Clip mold count")} value={values.processes.clipMoldCount} onChange={(v) => patchProcess({ clipMoldCount: v })} />
        <IntegerField label={t("Scatter count")} value={values.processes.scatterCount} onChange={(v) => patchProcess({ scatterCount: v })} />
        <IntegerField label={t("Pad print count")} value={values.processes.padPrintCount} onChange={(v) => patchProcess({ padPrintCount: v })} />
        <DecimalField label={t("UV area")} value={values.processes.uvArea} onChange={(v) => patchProcess({ uvArea: v })} precision={4} step={0.0001} />
        <IntegerField label={t("Assembly count")} value={values.processes.assembleCount} onChange={(v) => patchProcess({ assembleCount: v })} />
        <SelectField
          label={t("Difficulty")}
          value={values.processes.difficulty}
          onChange={(difficulty) => patchProcess({ difficulty: difficulty as QuotationDifficulty })}
          options={difficultyOptions}
        />
      </Section>

      <Section singleColumn={singleColumn} title={t("Packaging costs")}>
        <MoneyField label={t("Hang tag")} value={values.packaging.card} onChange={(v) => patchPackaging({ card: v })} />
        <MoneyField label={t("Blister")} value={values.packaging.blister} onChange={(v) => patchPackaging({ blister: v })} />
        <MoneyField label={t("Color box")} value={values.packaging.colorBox} onChange={(v) => patchPackaging({ colorBox: v })} />
        <MoneyField label={t("Bag")} value={values.packaging.bag} onChange={(v) => patchPackaging({ bag: v })} />
        <MoneyField label={t("Packing labor")} value={values.packaging.labor} onChange={(v) => patchPackaging({ labor: v })} />
        <MoneyField label={t("Carton")} value={values.packaging.carton} onChange={(v) => patchPackaging({ carton: v })} />
        <MoneyField label={t("Other")} value={values.packaging.other} onChange={(v) => patchPackaging({ other: v })} />
      </Section>

      <Section singleColumn={singleColumn} title={t("Overhead and pricing")}>
        <MoneyField label={t("Transport")} value={values.overhead.transport} onChange={(v) => patchOverhead({ transport: v })} />
        <MoneyField label={t("Other overhead")} value={values.overhead.other} onChange={(v) => patchOverhead({ other: v })} />
        <PercentField label={t("Margin")} value={values.pricing.margin} onChange={(v) => patchPricing({ margin: v })} min={0} max={0.99} />
        <PercentField label={t("Tax rate")} value={values.pricing.taxRate} onChange={(v) => patchPricing({ taxRate: v })} min={0} max={1} />
        <DecimalField label={t("USD min rate")} value={values.pricing.usdMinRate} onChange={(v) => patchPricing({ usdMinRate: v })} />
        <DecimalField label={t("USD max rate")} value={values.pricing.usdMaxRate} onChange={(v) => patchPricing({ usdMaxRate: v })} />
        <IntegerField label={t("Order quantity")} value={values.pricing.quantity} onChange={(v) => patchPricing({ quantity: v })} />
        <MoneyField label={t("Contract price")} value={values.pricing.contractPrice} onChange={(v) => patchPricing({ contractPrice: v })} />
        <DecimalField label={t("Commission rate")} value={values.pricing.commissionRate} onChange={(v) => patchPricing({ commissionRate: v })} />
        <Field>
          <FieldLabel>{t("Notes")}</FieldLabel>
          <Textarea value={values.notes} onChange={(event) => patch({ notes: event.target.value })} />
        </Field>
      </Section>
    </>
  );

  const results = (
    <>
      <ResultRow label={t("Material unit")} value={money(result.materialUnit)} hint={`${result.weight}g`} />
      <ResultRow label={t("Material total")} value={money(result.materialTotal)} />
      <ResultRow label={t("Pad print rate")} value={money(result.padPrintUnit)} hint={t("Follows weight tier")} />
      {values.mode === "injection" ? (
        <>
          <ResultRow label={t("Daily capacity")} value={`${Math.round(result.dailyCapacity).toLocaleString()} pcs`} />
          <ResultRow label={t("Machine cost")} value={money(result.machineCostPerPiece)} />
        </>
      ) : null}
      <ResultRow label={t("Spray cost")} value={money(result.sprayCost)} />
      <ResultRow label={t("UV cost")} value={money(result.uvCost)} />
      <ResultRow label={t("Assembly cost")} value={money(result.assemblyCost)} />
      <ResultRow label={t("Process total")} value={money(result.processTotal)} />
      <ResultRow label={t("Packaging total")} value={money(result.packagingTotal)} />
      <ResultRow label={t("Goods cost")} value={money(result.goodsCost)} />
      <ResultRow label={t("Total cost")} value={money(result.totalCost)} />
      <ResultRow label={t("Gross profit")} value={money(result.grossProfit)} />
      <ResultRow label={t("Ex-tax price")} value={money(result.exTaxPrice)} />
      <ResultRow label={t("Tax included price")} value={money(result.taxIncludedPrice)} />
      <ResultRow label={t("USD price range")} value={`$${formatInputNumber(result.usdMinPrice, { precision: 2, thousands: true })} – $${formatInputNumber(result.usdMaxPrice, { precision: 2, thousands: true })}`} />
      <ResultRow label={t("Order gross profit")} value={money(result.orderGrossProfit)} />
      <ResultRow label={t("Commission")} value={money(result.commission)} />
    </>
  );

  if (stacked) {
    return (
      <div className="space-y-3">
        <div className="rounded-xl border border-border bg-card">{renderInputs(true)}</div>
        <div className="rounded-xl border border-border bg-card px-5 py-3">{results}</div>
      </div>
    );
  }

  return (
    <Tabs defaultValue="inputs" className="flex-col">
      <TabsList className="rounded-xl bg-muted p-1">
        <TabsTrigger value="inputs">{t("Cost inputs")}</TabsTrigger>
        <TabsTrigger value="result">{t("Calculation")}</TabsTrigger>
      </TabsList>

      <TabsContent value="inputs" className="mt-3 rounded-xl border border-border bg-card">
        {renderInputs(false)}
      </TabsContent>

      <TabsContent value="result" className="mt-3 rounded-xl border border-border bg-card px-5 py-3">
        {results}
      </TabsContent>
    </Tabs>
  );
}
