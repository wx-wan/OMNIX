"use client";

import { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { useTranslation } from "react-i18next";
import { CirclePlus } from "lucide-react";

import { customerOps } from "@/api/customers/use-customers";
import { toCustomerPayload } from "@/views/apps/customers/customer-adapter";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CustomerFormFields } from "./customer-form-fields";
import { emptyContact, emptyCustomer, type CustomerInput } from "./new-customer-types";

/** 新建客户弹窗：字段区与事项详情共用 CustomerFormFields，一次事务提交。 */

export function NewContactFormDialog({
  open,
  onOpenChange,
  onSubmit,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 传入后改由调用方提交（如客户模块编辑态）；否则统一走 /api/customers 新建。 */
  onSubmit?: (form: CustomerInput) => Promise<void>;
  /** 编辑时传入已有客户数据，弹窗自动回填。 */
  initial?: CustomerInput | null;
}) {
  const { t } = useTranslation();
  const { mutate } = useSWRConfig();
  const [form, setForm] = useState<CustomerInput>(initial ?? emptyCustomer());
  const [submitting, setSubmitting] = useState(false);
  const editing = Boolean(initial);

  useEffect(() => {
    if (open) setForm(initial ?? emptyCustomer());
  }, [open, initial]);

  const close = () => onOpenChange(false);

  const submit = async () => {
    if (!form.name.trim()) {
      toast.error(t("Operation failed"), { description: t("Company name") });
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      if (onSubmit) await onSubmit(form);
      else await customerOps.create(toCustomerPayload(form));
      toast.success(editing ? t("Saved successfully") : t("Contact created"));
      await mutate((key) => typeof key === "string" && key.startsWith("/api/customers"));
      setForm(emptyCustomer());
      close();
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? close() : onOpenChange(true))}>
      <DialogContent
        className="flex h-[min(860px,calc(100vh-2rem))] w-[min(1040px,calc(100vw-2rem))] max-w-none flex-col gap-0 overflow-hidden border-0 p-0!"
        style={{ display: "flex", flexDirection: "column", maxWidth: "min(1040px, calc(100vw - 2rem))", backgroundColor: "var(--popover)", color: "var(--popover-foreground)", padding: 0 }}
      >
        <DialogHeader className="shrink-0 border-b border-border px-8 py-5">
          <DialogTitle className="text-xl font-semibold tracking-tight">{editing ? t("Edit customer") : t("New customer")}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">{t("Complete contact and company info")}</DialogDescription>
        </DialogHeader>

        <form
          id="new-customer-form"
          className="min-h-0 flex-1 space-y-8 overflow-y-auto p-8"
          onSubmit={(event) => { event.preventDefault(); void submit(); }}
        >
          <CustomerFormFields form={form} setForm={setForm} />
        </form>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted/50 px-8 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setForm((prev) => ({ ...prev, contacts: [...prev.contacts, emptyContact(false)] }))}
          >
            <CirclePlus /> {t("Add contact")}
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={close}>{t("Cancel")}</Button>
            <ButtonSaveDemo
              type="submit"
              form="new-customer-form"
              loading={submitting}
              disabled={submitting || !form.name.trim()}
            >
              {t("Save")}
            </ButtonSaveDemo>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default NewContactFormDialog;
