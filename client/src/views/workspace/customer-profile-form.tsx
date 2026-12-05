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
import {
  syncItemFormStatus,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";

/** 客户表单每个可见控件计一格进度。 */
const customerProgressValues = (form: CustomerInput): unknown[] => [
  form.name,
  form.country,
  form.customerType,
  form.source,
  form.website,
  ...form.contacts.flatMap((contact) => [
    contact.nickname,
    contact.email,
    contact.jobRank,
    contact.position,
    contact.birthday,
    contact.gender === "unset" ? "" : contact.gender,
    contact.contactNotes,
    contact.businessCardFiles,
    ...contact.socialAccounts.flatMap((account) => [account.platform, account.account]),
    ...contact.phoneNumbers.flatMap((phone) => [phone.areaCode, phone.number]),
  ]),
];

/**
 * 事项详情「新建客户」表单：与客户列表新建弹窗共用同一份字段区，
 * 去掉弹窗外壳与步骤编号后扁平同框展示，并保留事项 ↔ 客户的绑定回填。
 */
export function CustomerProfileForm({
  taskId,
  onProgressChange,
}: {
  taskId?: string;
  onProgressChange?: (progress: ItemFormProgress) => void;
}) {
  const { t } = useTranslation();
  const { mutate } = useSWRConfig();
  const [form, setForm] = useState<CustomerInput>(emptyCustomer);
  const [boundId, setBoundId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);
  const backfilledRef = useRef(false);
  const progress = useItemFormProgress(customerProgressValues(form), onProgressChange);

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

  /** 已有客户画像回填后，把已有表单进度补写回任务，避免历史数据仍显示 0%。 */
  useEffect(() => {
    if (!taskId || !boundId || backfilledRef.current) return;
    backfilledRef.current = true;
    void syncItemFormStatus(taskId, {
      filled: progress.filled,
      total: progress.total,
      percent: progress.percent,
    }).catch(() => {});
  }, [taskId, boundId, progress.filled, progress.total, progress.percent]);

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
      await Promise.all([
        syncItemFormStatus(taskId, progress),
        mutate((key) => typeof key === "string" && key.startsWith("/api/customers")),
      ]);
      toast.success(t("Saved successfully"));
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
