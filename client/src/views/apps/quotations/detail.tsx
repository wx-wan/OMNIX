"use client";

import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Download, Loader2 } from "lucide-react";
import useSWR from "swr";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import {
  calculateQuotation,
  defaultQuotationValues,
  type QuotationCalculation,
  type QuotationFormValues,
} from "@/api/quotations/calculation";
import { getQuotation, updateQuotation } from "@/api/quotations/use-quotations";
import { useProjectProducts } from "@/api/products/product-master";
import { useQuotationLines } from "@/api/quotations/use-quotation-lines";
import { useCostModel } from "@/api/settings/use-cost-model";
import { downloadQuotationExcel } from "@/lib/quotation-export";
import { formatCurrency, formatInputNumber } from "@/components/ui/input-number";
import { PropertiesPanel, PropertyRow } from "../../workspace/item-properties";
import { QuotationTabs } from "./quotation-form";

const money = formatCurrency;

export default function QuotationDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { costModel } = useCostModel();
  const [values, setValues] = useState<QuotationFormValues>(() => defaultQuotationValues(costModel));
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const { data: quotation, error, isLoading, mutate } = useSWR(
    id ? `/api/quotations/${id}` : null,
    () => getQuotation(id as string),
  );
  const { data: lines } = useQuotationLines(id ?? null);
  const { data: productLinks } = useProjectProducts({ projectId: quotation?.projectId ?? "" });
  const demandQuantityMap = useMemo(
    () => new Map((productLinks ?? []).map((pp) => [pp.id, pp.demandQuantity ?? 1])),
    [productLinks],
  );

  useEffect(() => {
    if (!quotation?.calculation) return;
    const base = defaultQuotationValues(costModel);
    const saved = quotation.calculation as Partial<QuotationFormValues>;
    setValues({
      ...base,
      ...saved,
      processes: { ...base.processes, ...saved.processes },
      packaging: { ...base.packaging, ...saved.packaging },
      overhead: { ...base.overhead, ...saved.overhead },
      pricing: { ...base.pricing, ...saved.pricing },
      customerId: quotation.customerId ?? saved.customerId ?? "",
    });
  }, [quotation?.id]);

  const result: QuotationCalculation = useMemo(() => calculateQuotation(values, costModel), [values, costModel]);

  if (isLoading) return <Loading />;
  if (error || !quotation) return <div className="p-10 text-sm text-muted-foreground">{t("Quotation not found")}</div>;

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updateQuotation(quotation.id, {
        customerId: values.customerId || null,
        projectId:
          quotation.projectId ??
          ((quotation.calculation as Record<string, unknown> | null)?.projectId as string | undefined) ??
          null,
        calculation: { ...values, ...result },
        amount: result.exTaxPrice,
        notes: values.productName,
      });
      await mutate();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSaving(false);
    }
  };

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadQuotationExcel(quotation, (key) => t(key), lines ?? undefined, demandQuantityMap);
      toast.success(t("Excel download started"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setDownloading(false);
    }
  };

  const sourceTaskId = (quotation.calculation as Record<string, unknown> | null)?.sourceTaskId as
    | string
    | undefined;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 p-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/apps/quotations" />}>{t("Quotations")}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{quotation.number}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="truncate text-2xl font-semibold tracking-tight">
            {values.productName || t("Untitled quotation")}
          </h1>
          <span className="text-sm font-medium text-blue-500">{quotation.number}</span>
          <span className="inline-flex h-6 items-center rounded-full bg-blue-500/10 px-2 text-xs font-medium text-blue-500">
            {t("Calculated")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-7" onClick={() => void download()} disabled={downloading}>
            {downloading ? <Loader2 className="size-4 animate-spin" /> : <Download />}
            {t("Download Excel")}
          </Button>
          <ButtonSaveDemo className="h-7" onClick={() => void save()} loading={saving}>
            {t("Save")}
          </ButtonSaveDemo>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-6 lg:flex-row">
        <div className="min-w-0 flex-1">
          <QuotationTabs values={values} setValues={setValues} result={result} />
        </div>

        <PropertiesPanel title={t("Details")}>
          <PropertyRow label={t("Quotation No.")}><span className="text-blue-500">{quotation.number}</span></PropertyRow>
          <PropertyRow label={t("Customer")}>{quotation.customerName ?? values.customerId ?? "—"}</PropertyRow>
          <PropertyRow label={t("Project No.")}>{quotation.projectNo ?? "—"}</PropertyRow>
          <PropertyRow label={t("Process mode")}>{t(values.mode === "injection" ? "Injection" : "Vinyl")}</PropertyRow>
          <PropertyRow label={t("Weight")}>{values.weight}g</PropertyRow>
          <PropertyRow label={t("Total cost")}>{money(result.totalCost)}</PropertyRow>
          <PropertyRow label={t("Ex-tax price")}>{money(result.exTaxPrice)}</PropertyRow>
          <PropertyRow label={t("Tax included price")}>{money(result.taxIncludedPrice)}</PropertyRow>
          <PropertyRow label={t("USD price range")}>
            ${formatInputNumber(result.usdMinPrice, { precision: 2, thousands: true })} – ${formatInputNumber(result.usdMaxPrice, { precision: 2, thousands: true })}
          </PropertyRow>
          {sourceTaskId ? (
            <PropertyRow label={t("Source task")}>
              <Link className="text-blue-500" to={`/issues/${sourceTaskId}?kind=task`}>
                {t("Open")}
              </Link>
            </PropertyRow>
          ) : null}
          <PropertyRow label={t("Updated")}>{new Date(quotation.updatedAt).toLocaleString("en-CA")}</PropertyRow>
        </PropertiesPanel>
      </div>
    </div>
  );
}
