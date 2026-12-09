"use client";

import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CircleCheck, Download, Loader2 } from "lucide-react";
import quotationTemplate from "@/assets/quotation-template.json";
import { Button } from "@/components/ui/button";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import type { UniverSheetsHandle } from "@/components/demo/UniverSheetsDemo";
import { useQuotationTemplates } from "@/api/quotation-templates/use-quotation-templates";
import {
  findQuotationForTask,
  updateQuotation,
  useQuotations,
} from "@/api/quotations/use-quotations";
import { useProjectProducts } from "@/api/products/product-master";
import { useQuotationLines } from "@/api/quotations/use-quotation-lines";
import { syncItemFormStatus, useItemFormProgress } from "@/api/workspace/item-form-status";
import {
  buildQuotationPreviewSnapshot,
  buildQuotationTemplateData,
} from "@/lib/quotation-export";
import { downloadUniverSnapshot } from "@/lib/univerToXlsx";

const UniverSheetsDemo = lazy(() => import("@/components/demo/UniverSheetsDemo"));

const isUniverSnapshot = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && "sheets" in value;

/**
 * 事项详情「发送报价」：复用价格核算生成的报价，展开当前模板供预览与修改。
 * 只做本地 Excel 下载，不发送邮件；保存或标记已发送时把当前画布冻结到报价的 document_json。
 */
export function QuotationPreviewItem({
  taskId,
  projectId,
  sent,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  sent?: boolean;
  onProgressChange?: (progress: ReturnType<typeof useItemFormProgress>) => void;
}) {
  const { t } = useTranslation();
  const univerRef = useRef<UniverSheetsHandle>(null);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [marking, setMarking] = useState(false);
  const { quotations, isLoading: quotationsLoading, mutate } = useQuotations();
  const { templates, isLoading: templatesLoading } = useQuotationTemplates();

  const linked = useMemo(
    () => findQuotationForTask(quotations, taskId, projectId),
    [quotations, taskId, projectId],
  );

  const template = useMemo(
    () =>
      templates.find((row) => row.id === linked?.templateId) ??
      templates.find((row) => row.name === "默认模板") ??
      templates[0],
    [templates, linked?.templateId],
  );
  const templateSnapshot = template?.sheetSnapshot ?? quotationTemplate;
  const savedSnapshot =
    linked?.documentJson && isUniverSnapshot(linked.documentJson) ? linked.documentJson : null;
  const { data: lines } = useQuotationLines(linked?.id ?? null);
  const { data: productLinks } = useProjectProducts({ projectId: projectId ?? "" });
  const demandQuantityMap = useMemo(
    () => new Map((productLinks ?? []).map((pp) => [pp.id, pp.demandQuantity ?? 1])),
    [productLinks],
  );
  const previewSnapshot = useMemo(() => {
    if (!linked) return undefined;
    if (savedSnapshot) return savedSnapshot;
    return buildQuotationPreviewSnapshot(linked, t, templateSnapshot, lines ?? undefined, demandQuantityMap);
  }, [linked, savedSnapshot, templateSnapshot, t, lines, demandQuantityMap]);
  const templateData = useMemo(
    () => (linked ? buildQuotationTemplateData(linked, t, lines ?? undefined, demandQuantityMap) : undefined),
    [linked, t, lines, demandQuantityMap],
  );
  const progress = useItemFormProgress([linked?.id], onProgressChange);

  const save = async () => {
    if (!linked || saving) return;
    const snapshot = await univerRef.current?.getSnapshot();
    if (!isUniverSnapshot(snapshot)) {
      toast.error(t("Operation failed"));
      return;
    }
    setSaving(true);
    try {
      await updateQuotation(linked.id, {
        documentJson: snapshot,
        templateId: template?.id ?? linked.templateId ?? null,
      });
      await mutate();
      univerRef.current?.loadSnapshot(snapshot);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSaving(false);
    }
  };

  const download = async () => {
    if (!linked || downloading) return;
    setDownloading(true);
    try {
      const snapshot = await univerRef.current?.getSnapshot();
      if (isUniverSnapshot(snapshot)) {
        await downloadUniverSnapshot(snapshot, `${linked.number || "quotation"}.xlsx`);
      }
      toast.success(t("Excel download started"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setDownloading(false);
    }
  };

  const markSent = async () => {
    if (!linked || !taskId || sent || marking) return;
    const snapshot = await univerRef.current?.getSnapshot();
    if (!isUniverSnapshot(snapshot)) {
      toast.error(t("Operation failed"));
      return;
    }
    setMarking(true);
    try {
      await updateQuotation(linked.id, {
        documentJson: snapshot,
        templateId: template?.id ?? linked.templateId ?? null,
      });
      await Promise.all([syncItemFormStatus(taskId, progress, "done"), mutate()]);
      univerRef.current?.loadSnapshot(snapshot);
      toast.success(t("Marked as sent"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setMarking(false);
    }
  };

  if (quotationsLoading || templatesLoading) return <Loading className="min-h-40" />;

  if (!linked || !previewSnapshot) {
    return (
      <section className="rounded-xl border border-border bg-card p-5">
        <p className="text-sm text-muted-foreground">{t("Complete price calculation first")}</p>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="text-base font-semibold">{t("Preview quotation")}</h2>
          <span className="truncate text-sm font-medium text-blue-500">{linked.number}</span>
        </div>
        <div className="flex items-center gap-2">
          <ButtonSaveDemo className="h-7" onClick={() => void save()} loading={saving}>
            {t("Save")}
          </ButtonSaveDemo>
          <Button size="sm" onClick={() => void download()} disabled={downloading}>
            {downloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            {t("Download Excel")}
          </Button>
          <Button
            size="sm"
            variant={sent ? "secondary" : "outline"}
            onClick={() => void markSent()}
            disabled={sent || marking || !taskId}
          >
            {marking
              ? <Loader2 className="size-3.5 animate-spin" />
              : <CircleCheck className={sent ? "size-3.5 text-teal-500" : "size-3.5"} />}
            {sent ? t("Sent") : t("Mark as sent")}
          </Button>
        </div>
      </div>
      <div className="h-[520px] p-3">
        <Suspense fallback={<Loading className="h-full" />}>
          <UniverSheetsDemo
            key={`${linked.id}:${template?.id ?? "builtin"}`}
            ref={univerRef}
            data={templateData}
            initialSnapshot={previewSnapshot}
            fill
            hidePanel
          />
        </Suspense>
      </div>
    </section>
  );
}

export default QuotationPreviewItem;
