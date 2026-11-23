"use client";

import { useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { useTranslation } from "react-i18next";
import { CirclePlus } from "lucide-react";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
import { CustomerFormFields } from "@/components/contacts/customer-form-fields";
import { emptyContact, emptyCustomer, type CustomerInput } from "@/components/contacts/new-customer-types";
import { toCustomerInput } from "@/views/apps/customers/customer-adapter";
import { getTaskCustomerId, submitCustomerForm } from "@/api/customers/customer-task-form";
import { getFetcher } from "@/api/global-fetcher";
import type { Customer } from "@/api/customers/use-customers";

/**
 * 事项详情「新建客户」表单：与客户列表新建弹窗共用同一份字段区，
 * 去掉弹窗外壳与步骤编号后扁平同框展示，并保留事项 ↔ 客户的绑定回填。
 */
export function CustomerProfileForm({ taskId }: { taskId?: string }) {
  const { t } = useTranslation();
  const { mutate } = useSWRConfig();
  const [form, setForm] = useState<CustomerInput>(emptyCustomer);
  const [boundId, setBoundId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!taskId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const id = await getTaskCustomerId(taskId);
        if (!id) return;
        const customer = await getFetcher(`/api/customers/${id}`) as Customer;
        if (!cancelled) {
          const next = toCustomerInput(customer);
          setForm({ ...next, contacts: next.contacts.length ? next.contacts : [emptyContact(true)] });
          setBoundId(id);
        }
      } catch {
        // 回填失败时保持空表单，不影响新建。
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [taskId]);

  const submit = async () => {
    if (!form.name.trim()) {
      toast.error(t("Operation failed"), { description: t("Company name") });
      return;
    }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const { id } = await submitCustomerForm(form, taskId, boundId);
      setBoundId(id);
      toast.success(t("Saved successfully"));
      await mutate((key) => typeof key === "string" && key.startsWith("/api/customers"));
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
      className="space-y-6"
      onSubmit={(event) => { event.preventDefault(); void submit(); }}
    >
      <CustomerFormFields form={form} setForm={setForm} layout="inline" />
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setForm((prev) => ({ ...prev, contacts: [...prev.contacts, emptyContact(false)] }))}
        >
          <CirclePlus /> {t("Add contact")}
        </Button>
        <ButtonSaveDemo type="submit" disabled={submitting || !form.name.trim()}>
          {submitting ? "…" : t("Save")}
        </ButtonSaveDemo>
      </div>
    </form>
  );
}

export default CustomerProfileForm;
