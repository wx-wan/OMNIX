"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useCustomerList } from "@/api/customers/use-customers";
import {
  autoFillWeightRates,
  injectionCode,
  type QuotationCalculation,
  type QuotationDifficulty,
  type QuotationFormValues,
  type QuotationMode,
  type QuotationWorkMode,
} from "@/api/quotations/calculation";

const money = (value: number) => `¥${value.toFixed(value < 10 ? 4 : 2)}`;
const num = (value: string) => (value.trim() === "" ? 0 : Number(value));

function NumberField({
  label,
  value,
  onChange,
  suffix,
  step = "any",
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  step?: string;
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <div className="relative">
        <Input
          type="number"
          step={step}
          value={Number.isFinite(value) ? value : ""}
          onChange={(event) => onChange(num(event.target.value))}
          className={suffix ? "pe-12" : undefined}
        />
        {suffix ? (
          <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">
            {suffix}
          </span>
        ) : null}
      </div>
    </Field>
  );
}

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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-b border-border px-5 py-5 last:border-b-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">{children}</div>
    </section>
  );
}

/**
 * 报价表单区：报价详情与「价格核算」事项详情共用同一份控件与核算结果，
 * 避免事项表单退化成二次新建弹窗或另写一套字段。
 */
export function QuotationTabs({
  values,
  setValues,
  result,
}: {
  values: QuotationFormValues;
  setValues: Dispatch<SetStateAction<QuotationFormValues>>;
  result: QuotationCalculation;
}) {
  const { t } = useTranslation();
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
  const { data: customers } = useCustomerList("", 1, 100);
  const customerOptions = [
    { value: "", label: t("No customer") },
    ...(customers?.items ?? []).map((customer) => ({ value: customer.id, label: customer.name })),
  ];
  const materialCode = injectionCode(values.material, values.color, values.shore);

  return (
    <Tabs defaultValue="inputs" className="flex-col">
      <TabsList className="rounded-xl bg-muted p-1">
        <TabsTrigger value="inputs">{t("Cost inputs")}</TabsTrigger>
        <TabsTrigger value="result">{t("Calculation")}</TabsTrigger>
      </TabsList>

      <TabsContent value="inputs" className="mt-3 rounded-xl border border-border bg-card">
        <Section title={t("Basic information")}>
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
          <NumberField
            label={t("Weight")}
            value={values.weight}
            onChange={(weight) => setValues((prev) => autoFillWeightRates({ ...prev, weight }))}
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
              <NumberField label={t("Cycle")} value={values.cycleSeconds} onChange={(cycleSeconds) => patch({ cycleSeconds })} suffix="s" />
              <NumberField label={t("Cavities")} value={values.cavities} onChange={(cavities) => patch({ cavities })} />
              <SelectField
                label={t("Production mode")}
                value={values.workMode}
                onChange={(workMode) => patch({ workMode: workMode as QuotationWorkMode })}
                options={[{ value: "auto", label: t("Automatic") }, { value: "semi", label: t("Semi-automatic") }]}
              />
            </>
          )}
          <SelectField
            label={t("Customer")}
            value={values.customerId}
            onChange={(customerId) => patch({ customerId })}
            options={customerOptions}
          />
        </Section>

        <Section title={t("Process costs")}>
          {values.mode === "vinyl" ? (
            <>
              <NumberField label={t("Pull count")} value={values.processes.pullCount} onChange={(v) => patchProcess({ pullCount: v })} />
              <NumberField label={t("Trim count")} value={values.processes.trimCount} onChange={(v) => patchProcess({ trimCount: v })} />
            </>
          ) : null}
          <NumberField label={t("Edge mold count")} value={values.processes.edgeMoldCount} onChange={(v) => patchProcess({ edgeMoldCount: v })} />
          <NumberField label={t("Clip mold count")} value={values.processes.clipMoldCount} onChange={(v) => patchProcess({ clipMoldCount: v })} />
          <NumberField label={t("Scatter count")} value={values.processes.scatterCount} onChange={(v) => patchProcess({ scatterCount: v })} />
          <NumberField label={t("Pad print count")} value={values.processes.padPrintCount} onChange={(v) => patchProcess({ padPrintCount: v })} />
          <NumberField label={t("UV area")} value={values.processes.uvArea} onChange={(v) => patchProcess({ uvArea: v })} />
          <NumberField label={t("Assembly count")} value={values.processes.assembleCount} onChange={(v) => patchProcess({ assembleCount: v })} />
          <SelectField
            label={t("Difficulty")}
            value={values.processes.difficulty}
            onChange={(difficulty) => patchProcess({ difficulty: difficulty as QuotationDifficulty })}
            options={difficultyOptions}
          />
        </Section>

        <Section title={t("Packaging costs")}>
          <NumberField label={t("Hang tag")} value={values.packaging.card} onChange={(v) => patchPackaging({ card: v })} />
          <NumberField label={t("Blister")} value={values.packaging.blister} onChange={(v) => patchPackaging({ blister: v })} />
          <NumberField label={t("Color box")} value={values.packaging.colorBox} onChange={(v) => patchPackaging({ colorBox: v })} />
          <NumberField label={t("Bag")} value={values.packaging.bag} onChange={(v) => patchPackaging({ bag: v })} />
          <NumberField label={t("Packing labor")} value={values.packaging.labor} onChange={(v) => patchPackaging({ labor: v })} />
          <NumberField label={t("Carton")} value={values.packaging.carton} onChange={(v) => patchPackaging({ carton: v })} />
          <NumberField label={t("Other")} value={values.packaging.other} onChange={(v) => patchPackaging({ other: v })} />
        </Section>

        <Section title={t("Overhead and pricing")}>
          <NumberField label={t("Transport")} value={values.overhead.transport} onChange={(v) => patchOverhead({ transport: v })} />
          <NumberField label={t("Management rate")} value={values.overhead.managementRate} onChange={(v) => patchOverhead({ managementRate: v })} />
          <NumberField label={t("Wastage rate")} value={values.overhead.wastageRate} onChange={(v) => patchOverhead({ wastageRate: v })} />
          <NumberField label={t("Other overhead")} value={values.overhead.other} onChange={(v) => patchOverhead({ other: v })} />
          <NumberField label={t("Margin")} value={values.pricing.margin} onChange={(v) => patchPricing({ margin: v })} />
          <NumberField label={t("Tax rate")} value={values.pricing.taxRate} onChange={(v) => patchPricing({ taxRate: v })} />
          <NumberField label={t("USD min rate")} value={values.pricing.usdMinRate} onChange={(v) => patchPricing({ usdMinRate: v })} />
          <NumberField label={t("USD max rate")} value={values.pricing.usdMaxRate} onChange={(v) => patchPricing({ usdMaxRate: v })} />
          <NumberField label={t("Order quantity")} value={values.pricing.quantity} onChange={(v) => patchPricing({ quantity: v })} />
          <NumberField label={t("Contract price")} value={values.pricing.contractPrice} onChange={(v) => patchPricing({ contractPrice: v })} />
          <NumberField label={t("Commission rate")} value={values.pricing.commissionRate} onChange={(v) => patchPricing({ commissionRate: v })} />
          <Field>
            <FieldLabel>{t("Notes")}</FieldLabel>
            <Textarea value={values.notes} onChange={(event) => patch({ notes: event.target.value })} />
          </Field>
        </Section>
      </TabsContent>

      <TabsContent value="result" className="mt-3 rounded-xl border border-border bg-card px-5 py-3">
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
        <ResultRow label={t("USD price range")} value={`$${result.usdMinPrice.toFixed(3)} – ${result.usdMaxPrice.toFixed(3)}`} />
        <ResultRow label={t("Order gross profit")} value={money(result.orderGrossProfit)} />
        <ResultRow label={t("Commission")} value={money(result.commission)} />
      </TabsContent>
    </Tabs>
  );
}
