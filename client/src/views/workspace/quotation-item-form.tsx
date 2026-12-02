"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { useProjectProducts } from "@/api/products/product-master";
import {
  autoFillWeightRates,
  calculateQuotation,
  defaultQuotationValues,
  type QuotationFormValues,
} from "@/api/quotations/calculation";
import { createQuotation, updateQuotation, useQuotations } from "@/api/quotations/use-quotations";
import {
  itemFormIntentFromProgress,
  syncItemFormStatus,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";
import { QuotationTabs } from "../apps/quotations/quotation-form";

const filledNumber = (value: number) => (value > 0 ? value : "");

/** 报价表单进度：必填/关键控件逐项计数，可选备注不计入。 */
const quotationProgressValues = (values: QuotationFormValues): unknown[] => [
  values.productName,
  values.mode,
  filledNumber(values.weight),
  ...(values.mode === "vinyl"
    ? [values.hardness]
    : [
        values.material,
        values.color,
        values.shore,
        values.machine,
        filledNumber(values.cycleSeconds),
        filledNumber(values.cavities),
        values.workMode,
      ]),
  filledNumber(values.processes.padPrintCount),
  filledNumber(values.processes.oilCoefficient),
  values.processes.difficulty,
  filledNumber(values.pricing.margin),
  filledNumber(values.pricing.taxRate),
  filledNumber(values.pricing.quantity),
];

/**
 * 事项详情「价格核算」：直接展示报价表单，不使用二次新建弹窗。
 * 保存即创建/更新报价，并由公共事项状态逻辑推进进度与完成状态。
 */
export function QuotationItemForm({
  taskId,
  projectId,
  customerId,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  customerId?: string | null;
  onProgressChange?: (progress: ItemFormProgress) => void;
}) {
  const { t } = useTranslation();
  const { quotations, mutate } = useQuotations();
  const { data: productLinks, isLoading } = useProjectProducts({ projectId: projectId ?? "" });
  const [values, setValues] = useState<QuotationFormValues>(defaultQuotationValues);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const prefilledRef = useRef(false);

  const linked = quotations.find(
    (row) => (row.calculation?.sourceTaskId as string | undefined) === taskId,
  );
  const progress = useItemFormProgress(quotationProgressValues(values), onProgressChange);
  const result = calculateQuotation(values);

  useEffect(() => {
    if (!linked?.calculation) return;
    const base = defaultQuotationValues();
    const saved = linked.calculation as Partial<QuotationFormValues>;
    setValues({
      ...base,
      ...saved,
      processes: { ...base.processes, ...saved.processes },
      packaging: { ...base.packaging, ...saved.packaging },
      overhead: { ...base.overhead, ...saved.overhead },
      pricing: { ...base.pricing, ...saved.pricing },
      customerId: linked.customerId ?? saved.customerId ?? customerId ?? "",
    });
    prefilledRef.current = true;
  }, [linked?.id, linked?.customerId, customerId]);

  useEffect(() => {
    if (linked || prefilledRef.current || !productLinks) return;
    const first = productLinks[0];
    if (!first) return;
    prefilledRef.current = true;
    setValues((prev) => ({
      ...prev,
      productName: first.customerProductName || first.product?.name || prev.productName,
      mode: first.product?.processes?.includes("injection") ? "injection" : "vinyl",
      customerId: customerId ?? prev.customerId,
    }));
  }, [linked?.id, productLinks, customerId]);

  const submit = async () => {
    if (submittingRef.current) return;
    if (!values.productName.trim()) {
      toast.error(t("Operation failed"), { description: t("Product name") });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const next = autoFillWeightRates({ ...values, productName: values.productName.trim() });
      const calculated = calculateQuotation(next);
      const payload = {
        customerId: next.customerId || null,
        projectId: projectId ?? null,
        calculation: {
          ...next,
          ...calculated,
          sourceTaskId: taskId ?? null,
          projectId: projectId ?? null,
        },
        amount: calculated.exTaxPrice,
        notes: next.productName.trim(),
      };
      if (linked) await updateQuotation(linked.id, payload);
      else await createQuotation(payload);
      await Promise.all([
        syncItemFormStatus(taskId, progress, itemFormIntentFromProgress(progress) === "completed" ? "done" : "in_progress"),
        mutate(),
      ]);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (isLoading) return <Loading className="min-h-40" />;

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <QuotationTabs values={values} setValues={setValues} result={result} />
      <div className="flex justify-end">
        <ButtonSaveDemo type="submit" disabled={submitting}>
          {submitting ? "…" : t("Save")}
        </ButtonSaveDemo>
      </div>
    </form>
  );
}

export default QuotationItemForm;
