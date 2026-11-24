"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CirclePlus, Trash2 } from "lucide-react";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  emptyProductLine,
  loadTaskProductLines,
  submitProductRequirementForm,
  toProductLine,
  type ProductRequirementLine,
} from "@/api/products/product-task-form";
import { revalidateProducts } from "@/api/products/use-products";

type LineKey = keyof ProductRequirementLine;

const FIELDS = [
  { key: "name", label: "Product name", required: true },
  { key: "description", label: "Requirement description", textarea: true, full: true },
  { key: "category", label: "Category" },
  { key: "mode", label: "Spec / model" },
  { key: "process", label: "Process" },
  { key: "certification", label: "Certification" },
  { key: "packaging", label: "Packaging" },
  { key: "quantity", label: "Quantity", numeric: true },
  { key: "unit", label: "Unit" },
  { key: "price", label: "Target price", numeric: true },
  { key: "requirementNo", label: "Requirement no." },
] as const;

/**
 * 事项详情「梳理产品需求」表单：一任务可产多条产品。
 * 整表提交后由服务端写 products + ProductArtifact，回填按 sourceTaskId 反查。
 */
export function ProductRequirementForm({ taskId }: { taskId?: string }) {
  const { t } = useTranslation();
  const [lines, setLines] = useState<ProductRequirementLine[]>([emptyProductLine()]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!taskId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const rows = await loadTaskProductLines(taskId);
        if (!cancelled) setLines(rows.length ? rows : [emptyProductLine()]);
      } catch {
        // 回填失败时保持空表单，不影响新建。
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [taskId]);

  const patch = (index: number, key: LineKey, value: string) =>
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, [key]: value } : line)),
    );

  const submit = async () => {
    if (!taskId) return;
    if (lines.some((line) => !line.name.trim())) {
      toast.error(t("Operation failed"), { description: t("Product name") });
      return;
    }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await submitProductRequirementForm(lines, taskId);
      setLines(result.items?.length ? result.items.map(toProductLine) : [emptyProductLine()]);
      toast.success(t("Saved successfully"));
      await revalidateProducts();
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) return <Loading className="min-h-40" />;

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => { event.preventDefault(); void submit(); }}
    >
      {lines.length ? lines.map((line, index) => (
        <div key={line.id ?? `new-${index}`} className="rounded-xl border border-border p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{t("Product")} {index + 1}</h3>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("Remove product")}
              title={t("Remove product")}
              onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((field) => {
              const id = `${field.key}-${index}`;
              const value = String(line[field.key as LineKey] ?? "");
              return (
                <Field
                  key={field.key}
                  className={cn("gap-1", "full" in field && field.full && "sm:col-span-2")}
                >
                  <FieldLabel
                    htmlFor={id}
                    className={cn(
                      "text-xs font-medium text-foreground",
                      "required" in field && field.required && "font-semibold",
                    )}
                  >
                    {t(field.label)}
                  </FieldLabel>
                  {"textarea" in field && field.textarea ? (
                    <Textarea
                      id={id}
                      rows={2}
                      value={value}
                      onChange={(event) => patch(index, field.key as LineKey, event.target.value)}
                    />
                  ) : (
                    <Input
                      id={id}
                      type={"numeric" in field && field.numeric ? "number" : "text"}
                      value={value}
                      onChange={(event) => patch(index, field.key as LineKey, event.target.value)}
                    />
                  )}
                </Field>
              );
            })}
          </div>
        </div>
      )) : <p className="py-4 text-sm text-muted-foreground">{t("No products yet")}</p>}

      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setLines((prev) => [...prev, emptyProductLine()])}
        >
          <CirclePlus /> {t("Add product")}
        </Button>
        <ButtonSaveDemo type="submit" disabled={submitting}>
          {submitting ? "…" : t("Save")}
        </ButtonSaveDemo>
      </div>
    </form>
  );
}

export default ProductRequirementForm;
