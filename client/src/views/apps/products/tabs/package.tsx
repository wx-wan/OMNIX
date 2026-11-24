"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import type { ProductPackageRecord } from "@/api/products/product-master";
import { upsertPackage } from "@/api/products/product-master";
import { Section, detailRow } from "../components/shared";
import type { ProductTabProps } from "./types";

type FormState = Record<string, string>;

const NUMERIC_FIELDS = [
  "packageLength", "packageWidth", "packageHeight", "packageWeight",
  "cartonQuantity", "cartonLength", "cartonWidth", "cartonHeight", "cartonGrossWeight",
] as const;

const toForm = (pkg: ProductPackageRecord | null): FormState => {
  const out: FormState = { packagingMethod: pkg?.packagingMethod ?? "" };
  NUMERIC_FIELDS.forEach((key) => {
    out[key] = pkg?.[key] == null ? "" : String(pkg[key]);
  });
  return out;
};

const numberOrNull = (value: string) => {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export default function PackageTab({ productId, product, onChanged }: ProductTabProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<FormState>(() => toForm(product.package));

  useEffect(() => {
    setForm(toForm(product.package));
  }, [product.package?.id, product.package?.updatedAt]);

  const set = (key: string, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const cbm = (() => {
    const length = Number(form.cartonLength);
    const width = Number(form.cartonWidth);
    const height = Number(form.cartonHeight);
    if (!length || !width || !height) return null;
    return (length * width * height) / 1_000_000;
  })();

  const save = async () => {
    const payload: Record<string, unknown> = {
      packagingMethod: form.packagingMethod || null,
    };
    NUMERIC_FIELDS.forEach((key) => {
      payload[key] = numberOrNull(form[key] ?? "");
    });
    try {
      await upsertPackage(productId, payload);
      await onChanged();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  return (
    <div className="text-sm outline-none">
      <Section title={t("Packaging info")}>
        <div className="grid gap-3 md:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="pkg-method">{t("Packaging method")}</FieldLabel>
            <Input
              id="pkg-method"
              value={form.packagingMethod ?? ""}
              onChange={(event) => set("packagingMethod", event.target.value)}
              placeholder={t("Color box")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="pkg-carton-qty">{t("Carton quantity")}</FieldLabel>
            <Input
              id="pkg-carton-qty"
              type="number"
              value={form.cartonQuantity ?? ""}
              onChange={(event) => set("cartonQuantity", event.target.value)}
            />
          </Field>
          {(["packageLength", "packageWidth", "packageHeight", "packageWeight"] as const).map(
            (key) => (
              <Field key={key}>
                <FieldLabel htmlFor={`pkg-${key}`}>{t(key)}</FieldLabel>
                <Input
                  id={`pkg-${key}`}
                  type="number"
                  value={form[key] ?? ""}
                  onChange={(event) => set(key, event.target.value)}
                />
              </Field>
            ),
          )}
        </div>
      </Section>

      <Section
        title={t("Carton")}
        last
        action={
          <Button size="sm" variant="outline" onClick={() => void save()}>
            {t("Save")}
          </Button>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {(["cartonLength", "cartonWidth", "cartonHeight", "cartonGrossWeight"] as const).map(
            (key) => (
              <Field key={key}>
                <FieldLabel htmlFor={`pkg-${key}`}>{t(key)}</FieldLabel>
                <Input
                  id={`pkg-${key}`}
                  type="number"
                  value={form[key] ?? ""}
                  onChange={(event) => set(key, event.target.value)}
                />
              </Field>
            ),
          )}
        </div>
        <div className="mt-3 divide-y divide-border">
          {detailRow(t("CBM"), cbm == null ? "—" : cbm.toFixed(6))}
        </div>
      </Section>
    </div>
  );
}
