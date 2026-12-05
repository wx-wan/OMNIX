import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, Download, FileSpreadsheet, MoreHorizontal, Pencil } from "lucide-react";
import quotationTemplate from "@/assets/quotation-template.json";
import {
  createQuotationTemplate,
  removeQuotationTemplate,
  updateQuotationTemplate,
  useQuotationTemplates,
  type QuotationTemplate,
} from "@/api/quotation-templates/use-quotation-templates";
import Button22, { DeleteConfirmPopover } from "@/components/shadcn-dashboard/button/button-22";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineInput } from "@/components/shadcn-dashboard/input/line-input";
import {
  PmsCard,
  PmsCell,
  PmsHeader,
  PmsPopover,
  PmsRow,
  type PmsColumn,
} from "../pms";
import { SettingsLayout } from "./index";

const TITLE_W = "w-48 min-w-48";
const COLUMNS: PmsColumn[] = [
  { label: "Name", w: TITLE_W },
  { label: "Type", w: "w-28" },
  { label: "Updated", w: "w-40" },
];

/** /settings/templates — 统一管理导出模板。 */
export default function SettingsTemplates() {
  const { t } = useTranslation();
  const { templates, isLoading } = useQuotationTemplates();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action();
      if (success) toast.success(success);
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  const startRename = (template: QuotationTemplate) => {
    setRenamingId(template.id);
    setRenameValue(template.name);
  };

  const commitRename = async (template: QuotationTemplate) => {
    const name = renameValue.trim();
    setRenamingId(null);
    if (!name || name === template.name) return;
    await run(() => updateQuotationTemplate(template.id, { name }), t("Saved"));
  };

  const createTemplate = () =>
    run(
      () =>
        createQuotationTemplate({
          name: t("New template"),
          sheetSnapshot: quotationTemplate as unknown as Record<string, unknown>,
        }),
      t("Template created"),
    );

  const duplicateTemplate = (template: QuotationTemplate) =>
    run(
      () =>
        createQuotationTemplate({
          name: `${template.name} ${t("Copy")}`,
          sheetSnapshot: template.sheetSnapshot,
        }),
      t("Template created"),
    );

  const deleteTemplate = (template: QuotationTemplate) =>
    run(() => removeQuotationTemplate(template.id), t("Template deleted"));

  const downloadTemplate = (template: QuotationTemplate) => {
    const blob = new Blob([JSON.stringify(template.sheetSnapshot, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${template.name || "template"}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <SettingsLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t("Export templates")}</CardTitle>
        </CardHeader>
        <CardContent>
        <PmsCard
          toolbar={
            <>
              <span className="text-xs text-muted-foreground">
                {t("N templates", { n: templates.length })}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={createTemplate}>
                {t("New template")}
              </Button>
            </>
          }
        >
          <PmsHeader
            columns={COLUMNS}
            titleW={TITLE_W}
            showColumnsButton={false}
            reserveActions
          />
          {isLoading ? (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">
              {t("Loading")}
            </div>
          ) : templates.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">
              {t("No templates")}
            </div>
          ) : (
            templates.map((template) => (
              <PmsRow
                key={template.id}
                icon={<FileSpreadsheet className="size-4 text-muted-foreground" />}
                title={template.name}
                href={renamingId === template.id ? undefined : `/settings/templates/${template.id}`}
                titleW={TITLE_W}
                titleContent={
                  renamingId === template.id ? (
                    <LineInput
                      autoFocus
                      aria-label={t("Template name")}
                      value={renameValue}
                      onChange={(event) => setRenameValue(event.target.value)}
                      onBlur={() => void commitRename(template)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") void commitRename(template);
                        if (event.key === "Escape") setRenamingId(null);
                      }}
                    />
                  ) : undefined
                }
                cells={
                  <>
                    <PmsCell w="w-28">
                      <span className="text-sm text-muted-foreground">
                        {template.docType === "quotation" ? t("Quotation") : template.docType}
                      </span>
                    </PmsCell>
                    <PmsCell w="w-40">
                      <span className="text-xs text-muted-foreground">
                        {new Date(template.updatedAt).toLocaleString()}
                      </span>
                    </PmsCell>
                  </>
                }
                actions={
                  <PmsPopover
                    icon={MoreHorizontal}
                    label={t("Template actions")}
                  >
                    <div className="flex flex-col gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="justify-start"
                        onClick={() => startRename(template)}
                      >
                        <Pencil className="size-4" /> {t("Rename")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="justify-start"
                        onClick={() => duplicateTemplate(template)}
                      >
                        <Copy className="size-4" /> {t("Duplicate")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="justify-start"
                        onClick={() => downloadTemplate(template)}
                      >
                        <Download className="size-4" /> {t("Download JSON")}
                      </Button>
                      <DeleteConfirmPopover
                        open={deleteId === template.id}
                        onOpenChange={(open) => setDeleteId(open ? template.id : null)}
                        title={t("Delete this template?")}
                        description={template.name}
                        onConfirm={() => deleteTemplate(template)}
                        triggerClassName="w-full"
                        side="left"
                        align="start"
                      >
                        <Button22
                          animated={false}
                          className="h-8 w-full justify-start bg-transparent px-3 text-destructive shadow-none"
                        />
                      </DeleteConfirmPopover>
                    </div>
                  </PmsPopover>
                }
              />
            ))
          )}
        </PmsCard>
        </CardContent>
      </Card>
    </SettingsLayout>
  );
}
