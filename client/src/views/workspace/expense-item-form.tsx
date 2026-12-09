"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import FileUploadMotion, {
  type UploadedFileResult,
} from "@/components/shadcn-dashboard/file-upload/file-upload-01";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createExpense,
  updateExpense,
  useExpenses,
  type ExpenseInput,
  type ExpenseRecord,
} from "@/api/expenses/use-expenses";
import { useCustomer } from "@/api/customers/use-customers";
import {
  syncItemFormStatus,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";

export const SAMPLE_FEE_TYPE = "sample_fee";

export const EXPENSE_STATUSES = ["pending", "paid", "cancelled"] as const;

export const PAYMENT_METHODS = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "other", label: "Other" },
] as const;

export const CURRENCIES = ["CNY", "USD", "EUR"] as const;

export const statusLabelKey = (status: string) =>
  status === "paid" ? "Paid" : status === "cancelled" ? "Cancelled" : "Pending";

export type ExpenseFormValues = {
  status: string;
  transactionNo: string;
  currencyCode: string;
  remittanceAmount: string;
  receivedAmount: string;
  receivedAt: string;
  paymentMethod: string;
  payerName: string;
  payerBank: string;
  payerAccount: string;
  fundAccount: string;
  attachments: UploadedFileResult[];
  description: string;
};

export type ExpenseContext = {
  customerId?: string | null;
  projectId?: string | null;
  sourceTaskId?: string | null;
};

export const emptyExpenseFormValues = (): ExpenseFormValues => ({
  status: "pending",
  transactionNo: "",
  currencyCode: "CNY",
  remittanceAmount: "",
  receivedAmount: "",
  receivedAt: "",
  paymentMethod: "",
  payerName: "",
  payerBank: "",
  payerAccount: "",
  fundAccount: "",
  attachments: [],
  description: "",
});

export const expenseProgressValues = (values: ExpenseFormValues): unknown[] => [
  values.remittanceAmount,
  values.receivedAmount,
  values.receivedAt,
  values.paymentMethod,
  values.currencyCode,
  values.status === "paid",
];

type PaymentDefaults = {
  payerName?: string | null;
  payerBank?: string | null;
  payerAccount?: string | null;
};

/** 客户来款信息默认值：只补空字段，不覆盖用户已录入内容。 */
export const applyCustomerPaymentDefaults = <T extends ExpenseFormValues>(
  values: T,
  customer?: PaymentDefaults | null,
): T => {
  if (!customer) return values;
  return {
    ...values,
    payerName: values.payerName || customer.payerName || "",
    payerBank: values.payerBank || customer.payerBank || "",
    payerAccount: values.payerAccount || customer.payerAccount || "",
  };
};

export const toDateInputValue = (value?: string | null): string => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

export const fromExpenseRecord = (expense: ExpenseRecord): ExpenseFormValues => ({
  status: expense.status,
  transactionNo: expense.transactionNo ?? "",
  currencyCode: expense.currencyCode || "CNY",
  remittanceAmount: expense.remittanceAmount == null ? "" : String(expense.remittanceAmount),
  receivedAmount: expense.receivedAmount == null ? "" : String(expense.receivedAmount),
  receivedAt: toDateInputValue(expense.receivedAt),
  paymentMethod: expense.paymentMethod ?? "",
  payerName: expense.payerName ?? "",
  payerBank: expense.payerBank ?? "",
  payerAccount: expense.payerAccount ?? "",
  fundAccount: expense.fundAccount ?? "",
  attachments: expense.attachments ?? [],
  description: expense.description ?? "",
});

const toNumberOrNull = (value: string): number | null => {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const toIsoDate = (value: string): string | null =>
  value ? new Date(`${value}T00:00:00`).toISOString() : null;

export const buildExpenseInput = (
  values: ExpenseFormValues,
  context: ExpenseContext,
): ExpenseInput => ({
  type: SAMPLE_FEE_TYPE,
  status: values.status,
  customerId: context.customerId ?? null,
  projectId: context.projectId ?? null,
  sourceTaskId: context.sourceTaskId ?? null,
  paymentMethod: values.paymentMethod || null,
  transactionNo: values.transactionNo.trim() || null,
  payerName: values.payerName.trim() || null,
  payerBank: values.payerBank.trim() || null,
  payerAccount: values.payerAccount.trim() || null,
  currencyCode: values.currencyCode,
  fundAccount: values.fundAccount.trim() || null,
  remittanceAmount: toNumberOrNull(values.remittanceAmount),
  receivedAmount: toNumberOrNull(values.receivedAmount),
  attachments: values.attachments,
  receivedAt: toIsoDate(values.receivedAt),
  description: values.description.trim() || null,
});

export const isExpenseFormValid = (values: ExpenseFormValues) => {
  if (!EXPENSE_STATUSES.includes(values.status as (typeof EXPENSE_STATUSES)[number])) return false;
  if (!/^[A-Z]{3}$/.test(values.currencyCode)) return false;
  const remittance = toNumberOrNull(values.remittanceAmount);
  if (remittance == null || remittance <= 0) return false;
  if (values.status !== "paid") return true;
  const received = toNumberOrNull(values.receivedAmount);
  return received != null && received > 0 && !!values.paymentMethod && !!values.receivedAt;
};

export function ExpenseFormFields({
  values,
  onChange,
  disabled = false,
}: {
  values: ExpenseFormValues;
  onChange: (values: ExpenseFormValues) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const set = (patch: Partial<ExpenseFormValues>) => onChange({ ...values, ...patch });
  const paymentLabel = PAYMENT_METHODS.find((method) => method.value === values.paymentMethod)?.label;

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="expense-status">{t("Status")}</FieldLabel>
        <Select
          value={values.status}
          onValueChange={(status) => set({ status: status ?? "pending" })}
          disabled={disabled}
        >
          <SelectTrigger id="expense-status">
            <SelectValue>{t(statusLabelKey(values.status))}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {EXPENSE_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {t(statusLabelKey(status))}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-transaction">{t("Transaction no.")}</FieldLabel>
        <Input
          id="expense-transaction"
          value={values.transactionNo}
          onChange={(event) => set({ transactionNo: event.target.value })}
          placeholder={t("Transaction no. placeholder")}
          disabled={disabled}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-currency">{t("Currency")}</FieldLabel>
        <Select
          value={values.currencyCode}
          onValueChange={(currencyCode) => set({ currencyCode: currencyCode ?? "CNY" })}
          disabled={disabled}
        >
          <SelectTrigger id="expense-currency">
            <SelectValue>{values.currencyCode}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {CURRENCIES.map((currency) => (
              <SelectItem key={currency} value={currency}>
                {currency}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-remittance">{t("Remittance amount")}</FieldLabel>
        <Input
          id="expense-remittance"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={values.remittanceAmount}
          onChange={(event) => set({ remittanceAmount: event.target.value })}
          placeholder="0.00"
          disabled={disabled}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-received-amount">{t("Received amount")}</FieldLabel>
        <Input
          id="expense-received-amount"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={values.receivedAmount}
          onChange={(event) => set({ receivedAmount: event.target.value })}
          placeholder="0.00"
          disabled={disabled}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-received">{t("Received date")}</FieldLabel>
        <DatePicker
          id="expense-received"
          value={values.receivedAt}
          onChange={(value) => set({ receivedAt: value ?? "" })}
          placeholder={t("Select a date")}
          disabled={disabled}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-payment">{t("Payment method")}</FieldLabel>
        <Select
          value={values.paymentMethod || "none"}
          onValueChange={(value) => set({ paymentMethod: value && value !== "none" ? value : "" })}
          disabled={disabled}
        >
          <SelectTrigger id="expense-payment">
            <SelectValue>{paymentLabel ? t(paymentLabel) : t("Payment method")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t("Payment method")}</SelectItem>
            {PAYMENT_METHODS.map((method) => (
              <SelectItem key={method.value} value={method.value}>
                {t(method.label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-payer">{t("Payer")}</FieldLabel>
        <Input
          id="expense-payer"
          value={values.payerName}
          onChange={(event) => set({ payerName: event.target.value })}
          placeholder={t("Payer placeholder")}
          disabled={disabled}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-payer-bank">{t("Payer bank")}</FieldLabel>
        <Input
          id="expense-payer-bank"
          value={values.payerBank}
          onChange={(event) => set({ payerBank: event.target.value })}
          placeholder={t("Payer bank placeholder")}
          disabled={disabled}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-payer-account">{t("Payer account")}</FieldLabel>
        <Input
          id="expense-payer-account"
          value={values.payerAccount}
          onChange={(event) => set({ payerAccount: event.target.value })}
          placeholder={t("Payer account placeholder")}
          disabled={disabled}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-fund-account">{t("Fund account")}</FieldLabel>
        <Input
          id="expense-fund-account"
          value={values.fundAccount}
          onChange={(event) => set({ fundAccount: event.target.value })}
          placeholder="Operating account"
          disabled={disabled}
        />
      </Field>
      <Field>
        <FieldLabel>{t("Attachments")}</FieldLabel>
        <FileUploadMotion
          compact
          multiple
          accept="image/*,application/pdf"
          value={values.attachments}
          onUploaded={(files) => set({ attachments: [...values.attachments, ...files] })}
          onRemove={(index) =>
            set({ attachments: values.attachments.filter((_, i) => i !== index) })
          }
          shellClassName="border-foreground/30"
          emptyStateClassName="border-foreground/40"
          titleKey="Upload payment receipt"
          hintKey="Drag or drop files here or click to upload"
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="expense-description">{t("Description")}</FieldLabel>
        <Textarea
          id="expense-description"
          rows={3}
          value={values.description}
          onChange={(event) => set({ description: event.target.value })}
          disabled={disabled}
        />
      </Field>
    </FieldGroup>
  );
}

/**
 * 事项详情「收取样品费用」：在当前事项内建立费用单，
 * 支持先建单（pending）后补到账信息（paid）。
 */
export function ExpenseItemForm({
  taskId,
  projectId,
  customerId,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  customerId?: string | null;
  onProgressChange?: (progress: ItemFormProgress) => void;
}) {
  const { t } = useTranslation();
  const { expenses, isLoading, mutate } = useExpenses();
  const { data: customer } = useCustomer(customerId ?? null);
  const [values, setValues] = useState<ExpenseFormValues>(emptyExpenseFormValues);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const defaultsAppliedFor = useRef<string | null>(null);

  const linked = expenses.find(
    (row) => row.sourceTaskId === taskId && row.type === SAMPLE_FEE_TYPE,
  );
  const progress = useItemFormProgress(expenseProgressValues(values), onProgressChange);

  useEffect(() => {
    if (linked) {
      defaultsAppliedFor.current = null;
      setValues(fromExpenseRecord(linked));
      return;
    }
    if (!customerId || !customer || defaultsAppliedFor.current === customerId) return;
    defaultsAppliedFor.current = customerId;
    setValues((prev) => applyCustomerPaymentDefaults(prev, customer));
  }, [linked?.id, customerId, customer]);

  const submit = async () => {
    if (submittingRef.current) return;
    if (!isExpenseFormValid(values)) {
      toast.error(t("Operation failed"), { description: t("Remittance amount") });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const input = buildExpenseInput(values, {
        customerId,
        projectId,
        sourceTaskId: taskId,
      });
      if (linked) await updateExpense(linked.id, input);
      else await createExpense(input);
      await Promise.all([syncItemFormStatus(taskId, progress), mutate()]);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (isLoading) return <Loading className="min-h-40" />;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => { event.preventDefault(); void submit(); }}
    >
      <ExpenseFormFields values={values} onChange={setValues} />
      <div className="flex justify-end">
        <ButtonSaveDemo
          type="submit"
          loading={submitting}
          disabled={submitting || !isExpenseFormValid(values)}
        >
          {t("Save")}
        </ButtonSaveDemo>
      </div>
    </form>
  );
}

export default ExpenseItemForm;
