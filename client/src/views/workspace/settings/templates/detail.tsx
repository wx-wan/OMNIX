import { lazy, Suspense, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import useSWR from "swr";
import { ArrowLeft, Download, Loader2 } from "lucide-react";
import {
  getQuotationTemplate,
  updateQuotationTemplate,
  type QuotationTemplate,
} from "@/api/quotation-templates/use-quotation-templates";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { UniverSheetsHandle } from "@/components/demo/UniverSheetsDemo";
import { SettingsLayout } from "../index";

const UniverSheetsDemo = lazy(() => import("@/components/demo/UniverSheetsDemo"));

/** /settings/templates/:id — 复用 OMNIX Univer 公共组件在线编辑导出模板。 */
export default function SettingsTemplateDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const sheetRef = useRef<UniverSheetsHandle | null>(null);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const { data: template, error, isLoading, mutate } = useSWR<QuotationTemplate>(
    id ? `/api/quotation-templates/${id}` : null,
    () => getQuotationTemplate(id as string),
  );

  const save = async () => {
    if (!template || saving) return;
    setSaving(true);
    try {
      const snapshot = await sheetRef.current?.getSnapshot();
      if (!snapshot || typeof snapshot !== "object") {
        throw new Error(t("Invalid template snapshot"));
      }
      await updateQuotationTemplate(template.id, {
        sheetSnapshot: snapshot as Record<string, unknown>,
      });
      await mutate();
      toast.success(t("Saved"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSaving(false);
    }
  };

  const download = async () => {
    if (!template || downloading) return;
    setDownloading(true);
    try {
      await sheetRef.current?.exportXlsx(`${template.name || "template"}.xlsx`);
      toast.success(t("Excel download started"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setDownloading(false);
    }
  };

  const back = (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={t("Back to templates")}
      onClick={() => navigate("/settings/templates")}
    >
      <ArrowLeft />
    </Button>
  );

  return (
    <SettingsLayout>
      <div className="flex h-full min-h-0 flex-col gap-4">
        <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 border-b py-3">
            <div className="flex min-w-0 items-center gap-2">
              {back}
              <CardTitle className="truncate">{template?.name ?? t("Templates")}</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void download()}
                disabled={!template || downloading}
              >
                {downloading ? <Loader2 className="size-4 animate-spin" /> : <Download />}
                {t("Download Excel")}
              </Button>
              <ButtonSaveDemo onClick={() => void save()} disabled={!template} loading={saving}>
                {t("Save")}
              </ButtonSaveDemo>
            </div>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 overflow-hidden p-3">
            {isLoading ? (
              <Skeleton className="h-full w-full rounded-lg" />
            ) : error || !template ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                {t("Template not found")}
              </div>
            ) : (
              <div className="h-full min-h-0 rounded-lg border border-border">
                <Suspense fallback={<Skeleton className="h-full w-full rounded-lg" />}>
                  <UniverSheetsDemo
                    key={template.id}
                    ref={sheetRef}
                    initialSnapshot={template.sheetSnapshot}
                    templateMode
                    persistLoop
                    fill
                  />
                </Suspense>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </SettingsLayout>
  );
}
