"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { upsertProcessConfigs } from "@/api/products/product-master";
import { PROCESS_LABELS } from "../constants";
import { EmptyState, Section, asStringArray } from "../components/shared";
import type { ProductTabProps } from "./types";

export default function ProcessConfigsTab({
  productId,
  product,
  onChanged,
}: ProductTabProps) {
  const { t } = useTranslation();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const processes = asStringArray(product.processes);

  const configOf = (key: string) =>
    product.processConfigs.find((item) => item.processKey === key)?.config ?? {};

  const save = async (key: string) => {
    let config: Record<string, unknown> = {};
    try {
      config = JSON.parse(drafts[key] ?? "{}") as Record<string, unknown>;
    } catch {
      toast.error(t("Invalid JSON"));
      return;
    }
    try {
      await upsertProcessConfigs(productId, { items: [{ processKey: key, config }] });
      await onChanged();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  if (!processes.length) {
    return (
      <div className="text-sm outline-none">
        <Section title={t("Process config")} last>
          <EmptyState message={t("No processes configured")} />
        </Section>
      </div>
    );
  }

  return (
    <div className="text-sm outline-none">
      {processes.map((key, index) => (
        <Section
          key={key}
          title={t(PROCESS_LABELS[key] ?? key)}
          last={index === processes.length - 1}
          action={
            <Button size="sm" variant="outline" onClick={() => void save(key)}>
              {t("Save")}
            </Button>
          }
        >
          <Textarea
            rows={6}
            value={drafts[key] ?? JSON.stringify(configOf(key), null, 2)}
            onChange={(event) =>
              setDrafts((current) => ({ ...current, [key]: event.target.value }))
            }
            placeholder='{"wallThickness":"2mm"}'
          />
        </Section>
      ))}
    </div>
  );
}
