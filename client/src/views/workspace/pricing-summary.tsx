"use client";

import { useTranslation } from "react-i18next";
import type { RefObject } from "react";
import { Package } from "lucide-react";
import InputNumber, { formatCurrency, formatInputNumber } from "@/components/ui/input-number";
import type { QuotationSummary } from "@/api/quotations/calculation";
import type { PricingEditor } from "./quotation-item-form";

const money = formatCurrency;

function SummaryRow({
  label,
  value,
  muted,
}: {
  label: string;
  value: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className={muted ? "text-muted-foreground" : ""}>{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

/**
 * 右侧「产品汇总」：参考 forms-03 Order Summary 卡片，放在事项概况下方。
 * 产品行 → 分隔线 → 成本/毛利明细 → 分隔线 → 含税总价；毛利率可手输百分比（默认值取自成本设置），税率与提成比例取自成本设置不展示，数量与最终价可编辑。
 */
export function PricingSummaryCard({
  summary,
  images = [],
  onEditRef,
}: {
  summary: QuotationSummary;
  images?: string[];
  onEditRef?: RefObject<PricingEditor | null>;
}) {
  const { t } = useTranslation();
  const edit = (patch: Parameters<PricingEditor>[0]) => onEditRef?.current?.(patch);
  return (
    <section className="rounded-xl bg-muted p-5">
      <h2 className="text-base font-semibold">{t("Product summary")}</h2>

      <div className="mt-4 flex items-start gap-3">
        <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background">
          {images[0] ? (
            <>
              <img src={images[0]} alt="" className="size-full object-cover" />
              {images.length > 1 ? (
                <span className="absolute bottom-0 right-0 bg-foreground/80 px-1 text-[10px] font-medium leading-4 text-background">
                  {images.length}
                </span>
              ) : null}
            </>
          ) : (
            <Package className="size-6 text-muted-foreground" strokeWidth={1.5} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-medium leading-snug">{t("Quotation")}</span>
            <span className="shrink-0 text-sm font-medium tabular-nums">{money(summary.exTaxPrice)}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Quantity")}: {summary.quantity}
          </p>
        </div>
      </div>

      <div className="my-4 border-t border-border" />

      <div className="flex flex-col gap-3">
        <SummaryRow label={t("Total cost")} value={money(summary.totalCost)} />
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{t("Margin")}</span>
          <InputNumber
            value={summary.margin}
            onValueChange={(margin) => edit({ margin })}
            mode="percent"
            precision={1}
            step={0.01}
            trimTrailingZeros
            min={0}
            max={0.99}
            showStepper={false}
            className="w-24"
          />
        </div>
        <SummaryRow label={t("Gross profit")} value={money(summary.grossProfit)} />
        <SummaryRow label={t("Ex-tax price")} value={money(summary.exTaxPrice)} />
        <SummaryRow
          label={t("USD min price")}
          value={`$${formatInputNumber(summary.usdMinPrice, { precision: 2, thousands: true })}`}
        />
        <SummaryRow
          label={t("USD max price")}
          value={`$${formatInputNumber(summary.usdMaxPrice, { precision: 2, thousands: true })}`}
        />
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{t("Order quantity")}</span>
          <InputNumber
            value={summary.quantity}
            onValueChange={(quantity) => edit({ quantity })}
            precision={0}
            step={1}
            thousands
            showStepper={false}
            className="w-24"
          />
        </div>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{t("Final ex-tax price")}</span>
          <InputNumber
            value={summary.contractPrice}
            onValueChange={(contractPrice) => edit({ contractPrice })}
            precision={2}
            step={0.01}
            thousands
            showStepper={false}
            className="w-24"
          />
        </div>
        <SummaryRow label={t("Ex-tax sales amount")} value={money(summary.salesAmount)} />
        <SummaryRow label={t("Total gross profit")} value={money(summary.orderGrossProfit)} />
        <SummaryRow label={t("Commission")} value={money(summary.commission)} />
      </div>

      <div className="my-4 border-t border-border" />

      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-base font-semibold">{t("Total")}</p>
          <p className="text-xs text-muted-foreground">{t("Including taxes")}</p>
        </div>
        <span className="text-2xl font-semibold tabular-nums">{money(summary.taxIncludedPrice)}</span>
      </div>
    </section>
  );
}

export default PricingSummaryCard;
