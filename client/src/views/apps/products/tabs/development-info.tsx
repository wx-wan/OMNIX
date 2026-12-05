"use client";

import { useTranslation } from "react-i18next";

import { Section, detailRow } from "../components/shared";
import type { ProductTabProps } from "./types";

const DEVELOPMENT_TARGET_LABELS: Record<string, string> = {
  "3d_sample": "Develop to 3D sample",
  mold_seed_sample: "Develop to mold seed sample",
};

export default function DevelopmentInfoTab({ product }: ProductTabProps) {
  const { t } = useTranslation();
  const info = product.developmentInfo;
  const packagingSize =
    info?.packagingLength == null && info?.packagingWidth == null && info?.packagingHeight == null
      ? "—"
      : [
          info?.packagingLength ?? "—",
          info?.packagingWidth ?? "—",
          info?.packagingHeight ?? "—",
        ].join(" × ");

  return (
    <div className="text-sm outline-none">
      <Section title={t("Development info")}>
        <div className="divide-y divide-border">
          {detailRow(t("Design type"), info?.developmentTarget ? t(DEVELOPMENT_TARGET_LABELS[info.developmentTarget] ?? info.developmentTarget) : "—")}
          {detailRow(t("Color number"), info?.colorNo ?? "—")}
          {detailRow(t("Weight"), info?.weight ?? "—")}
          {detailRow(t("Sample quantity"), info?.sampleQuantity == null ? "—" : String(info.sampleQuantity))}
          {detailRow(t("Functional requirement"), info?.functionalRequirement ?? "—")}
          {detailRow(t("Acceptance criteria"), info?.acceptanceCriteria ?? "—")}
          {detailRow(t("Packaging size"), packagingSize)}
          {detailRow(t("Packaging note"), info?.packagingRequirement ?? "—")}
          {detailRow(t("Remark"), info?.remark ?? "—")}
        </div>
      </Section>

      <Section title={t("Design attachments")} last>
        {info?.attachments?.length ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {info.attachments.map((file, index) => (
              <a
                key={`${file.url}-${index}`}
                href={file.url}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 items-center justify-between rounded-lg border border-border px-3 py-2 transition-colors hover:bg-muted"
              >
                <span className="min-w-0 truncate">{file.name || t("Open")}</span>
                <span className="ml-2 shrink-0 text-xs text-muted-foreground">
                  {t(file.kind || "Other")}
                </span>
              </a>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("No attachments")}</p>
        )}
      </Section>
    </div>
  );
}
