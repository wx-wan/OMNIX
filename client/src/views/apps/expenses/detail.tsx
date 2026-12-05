"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { getExpense, updateExpense } from "@/api/expenses/use-expenses";
import { useWorkspace } from "@/api/workspace/use-workspace";
import { AttachmentChip } from "../shared";
import { PropertiesPanel, PropertyRow } from "../../workspace/item-properties";
import {
  buildExpenseInput,
  emptyExpenseFormValues,
  fromExpenseRecord,
  isExpenseFormValid,
  ExpenseFormFields,
  PAYMENT_METHODS,
  statusLabelKey,
  type ExpenseFormValues,
} from "../../workspace/expense-item-form";

const money = (value: number | null, currencyCode: string) =>
  value == null
    ? "—"
    : `${currencyCode} ${value.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

const date = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-CA") : "—";

export default function ExpenseDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { projectName } = useWorkspace();
  const [values, setValues] = useState<ExpenseFormValues>(emptyExpenseFormValues);
  const [saving, setSaving] = useState(false);
  const { data: expense, error, isLoading, mutate } = useSWR(
    id ? `/api/expenses/${id}` : null,
    () => getExpense(id as string),
  );

  useEffect(() => {
    if (expense) setValues(fromExpenseRecord(expense));
  }, [expense?.id]);

  if (isLoading) return <Loading />;
  if (error || !expense) {
    return <div className="p-10 text-sm text-muted-foreground">{t("Expense not found")}</div>;
  }

  const save = async () => {
    if (saving || !isExpenseFormValid(values)) return;
    setSaving(true);
    try {
      await updateExpense(
        expense.id,
        buildExpenseInput(values, {
          customerId: expense.customerId,
          projectId: expense.projectId,
          sourceTaskId: expense.sourceTaskId,
        }),
      );
      await mutate();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSaving(false);
    }
  };

  const statusLabel = t(statusLabelKey(expense.status));
  const statusClass =
    expense.status === "paid"
      ? "text-emerald-500"
      : expense.status === "cancelled"
        ? "text-destructive"
        : "text-amber-500";
  const paymentLabel = PAYMENT_METHODS.find((method) => method.value === expense.paymentMethod)?.label;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 p-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/apps/expenses" />}>{t("Expenses")}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{expense.number}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{t("Sample fee")}</h1>
          <span className="text-sm font-medium text-blue-500">{expense.number}</span>
          <span className={`inline-flex h-6 items-center rounded-full bg-muted px-2 text-xs font-medium ${statusClass}`}>
            {statusLabel}
          </span>
        </div>
        <ButtonSaveDemo
          type="submit"
          form="expense-detail-form"
          className="h-7"
          disabled={saving || !isExpenseFormValid(values)}
        >
          {saving ? "…" : t("Save")}
        </ButtonSaveDemo>
      </div>

      <div className="flex min-w-0 flex-col gap-6 lg:flex-row">
        <div className="min-w-0 flex-1">
          <form id="expense-detail-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <ExpenseFormFields values={values} onChange={setValues} />
          </form>
          {expense.attachments.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium">{t("Attachments")}</p>
              {expense.attachments.map((file) => (
                <AttachmentChip
                  key={file.url}
                  name={file.filename ?? file.name ?? file.url}
                  size="—"
                  href={file.url}
                />
              ))}
            </div>
          ) : null}
        </div>

        <PropertiesPanel title={t("Details")}>
          <PropertyRow label={t("Expense No.")}><span className="text-blue-500">{expense.number}</span></PropertyRow>
          <PropertyRow label={t("Transaction no.")}>{expense.transactionNo ?? "—"}</PropertyRow>
          <PropertyRow label={t("Type")}>{t("Sample fee")}</PropertyRow>
          <PropertyRow label={t("Customer")}>{expense.customerName ?? "—"}</PropertyRow>
          <PropertyRow label={t("Project No.")}>{expense.projectNo ?? "—"}</PropertyRow>
          <PropertyRow label={t("Project")}>{expense.projectId ? projectName(expense.projectId) : "—"}</PropertyRow>
          <PropertyRow label={t("Status")}><span className={statusClass}>{statusLabel}</span></PropertyRow>
          <PropertyRow label={t("Currency")}>{expense.currencyCode}</PropertyRow>
          <PropertyRow label={t("Remittance amount")}>{money(expense.remittanceAmount, expense.currencyCode)}</PropertyRow>
          <PropertyRow label={t("Received amount")}>{money(expense.receivedAmount, expense.currencyCode)}</PropertyRow>
          <PropertyRow label={t("Payment method")}>{paymentLabel ? t(paymentLabel) : "—"}</PropertyRow>
          <PropertyRow label={t("Payer")}>{expense.payerName ?? "—"}</PropertyRow>
          <PropertyRow label={t("Payer bank")}>{expense.payerBank ?? "—"}</PropertyRow>
          <PropertyRow label={t("Payer account")}>{expense.payerAccount ?? "—"}</PropertyRow>
          <PropertyRow label={t("Fund account")}>{expense.fundAccount ?? "—"}</PropertyRow>
          <PropertyRow label={t("Received date")}>{date(expense.receivedAt)}</PropertyRow>
          <PropertyRow label={t("Expected collection date")}>{date(expense.dueDate)}</PropertyRow>
          {expense.sourceTaskId ? (
            <PropertyRow label={t("Source task")}>
              <Link className="text-blue-500" to={`/issues/${expense.sourceTaskId}?kind=task`}>
                {t("Open")}
              </Link>
            </PropertyRow>
          ) : null}
          <PropertyRow label={t("Updated")}>{new Date(expense.updatedAt).toLocaleString("en-CA")}</PropertyRow>
        </PropertiesPanel>
      </div>
    </div>
  );
}
