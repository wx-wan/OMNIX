"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { useUsers } from "@/api/auth/use-users";
import {
  ACTIVE_STATUS_LABELS,
  ACTIVE_STATUS_TONE,
  AUDIENCE_LABELS,
  CUSTOM_MODE_LABELS,
  PENDING_TONE,
  PROCESS_LABELS,
  PRODUCT_SOURCE_LABELS,
} from "../constants";
import {
  Section,
  detailRow,
  displayValue,
  formatDate,
  asStringArray,
} from "../components/shared";
import type { ProductTabProps } from "./types";

export default function BasicInfoTab({ product }: ProductTabProps) {
  const { t } = useTranslation();
  const { users } = useUsers();
  const ownerName =
    users.find((user) => user.id === product.ownerId)?.name ?? product.ownerId ?? "—";
  const label = (map: Record<string, string>, key?: string | null) =>
    key ? t(map[key] ?? key) : "—";

  return (
    <div className="text-sm outline-none">
      <Section title={t("Basic info")}>
        <div className="divide-y divide-border">
          {detailRow(t("Product name"), product.name || t("Name pending"))}
          {detailRow(t("English name"), displayValue(product.nameEn))}
          {detailRow(t("Model no."), displayValue(product.modelNo))}
          {detailRow(t("Product no."), displayValue(product.productNo))}
          {detailRow(t("Product category"), product.category?.name ?? "—")}
          {detailRow(
            t("Product status"),
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                ACTIVE_STATUS_TONE[product.activeStatus] ?? "bg-muted text-muted-foreground"
              }`}
            >
              {label(ACTIVE_STATUS_LABELS, product.activeStatus)}
            </span>,
          )}
          {product.namePending ? (
            detailRow(
              t("Name pending"),
              <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${PENDING_TONE}`}>
                {t("To be completed")}
              </span>,
            )
          ) : null}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {product.description || t("No description")}
        </p>
      </Section>

      <Section title={t("Classification")}>
        <div className="divide-y divide-border">
          {detailRow(t("Custom mode"), label(CUSTOM_MODE_LABELS, product.customMode))}
          {detailRow(t("Product source"), label(PRODUCT_SOURCE_LABELS, product.productSource))}
          {detailRow(t("Audience"), label(AUDIENCE_LABELS, product.audience))}
          {detailRow(
            t("Processes"),
            <div className="flex flex-wrap justify-end gap-1">
              {asStringArray(product.processes).length ? (
                asStringArray(product.processes).map((key) => (
                  <Badge key={key} variant="secondary">
                    {label(PROCESS_LABELS, key)}
                  </Badge>
                ))
              ) : (
                <span>—</span>
              )}
            </div>,
          )}
          {detailRow(
            t("Tags"),
            <div className="flex flex-wrap justify-end gap-1">
              {asStringArray(product.tags).length ? (
                asStringArray(product.tags).map((tag) => (
                  <Badge key={tag} variant="outline">{tag}</Badge>
                ))
              ) : (
                <span>—</span>
              )}
            </div>,
          )}
        </div>
      </Section>

      <Section title={t("Commercial reference")}>
        <div className="divide-y divide-border">
          {detailRow(t("Reference MOQ"), displayValue(product.referenceMoq))}
          {detailRow(
            t("Reference lead time"),
            product.referenceLeadTimeDays != null
              ? t("N days", { n: product.referenceLeadTimeDays })
              : "—",
          )}
          {detailRow(t("Owner"), ownerName)}
          {detailRow(t("Created at"), formatDate(product.createdAt))}
          {detailRow(t("Updated at"), formatDate(product.updatedAt))}
        </div>
      </Section>

      <Section title={t("Legacy fields")} last>
        <div className="divide-y divide-border">
          {detailRow(t("Old mode"), displayValue(product.mode))}
          {detailRow(t("Old status"), displayValue(product.status))}
          {detailRow(t("Old source type"), displayValue(product.sourceType))}
          {detailRow(t("Old revision"), displayValue(product.revision))}
          {detailRow(t("Old project ID"), displayValue(product.projectId))}
          {detailRow(t("Old source task"), displayValue(product.sourceTaskId))}
        </div>
      </Section>
    </div>
  );
}
