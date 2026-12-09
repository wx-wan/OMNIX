import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { useCustomer, useCustomerList } from "@/api/customers/use-customers";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ExpenseFormFields,
  applyCustomerPaymentDefaults,
  emptyExpenseFormValues,
  isExpenseFormValid,
  type ExpenseFormValues,
} from "../../workspace/expense-item-form";

export type NewExpenseValues = ExpenseFormValues & { customerId: string };

export function NewExpenseDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: NewExpenseValues) => Promise<void>;
}) {
  const { t } = useTranslation();
  const { data: customers } = useCustomerList("", 1, 100);
  const [values, setValues] = useState<NewExpenseValues>({
    ...emptyExpenseFormValues(),
    customerId: "",
  });
  const { data: selectedCustomer } = useCustomer(values.customerId || null);
  const [submitting, setSubmitting] = useState(false);
  const defaultsAppliedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    defaultsAppliedFor.current = null;
    setValues({ ...emptyExpenseFormValues(), customerId: "" });
    setSubmitting(false);
  }, [open]);

  useEffect(() => {
    const id = values.customerId;
    if (!id || !selectedCustomer || defaultsAppliedFor.current === id) return;
    defaultsAppliedFor.current = id;
    setValues((prev) => applyCustomerPaymentDefaults(prev, selectedCustomer));
  }, [values.customerId, selectedCustomer]);

  const customerLabel = values.customerId
    ? customers?.items.find((customer) => customer.id === values.customerId)?.name ?? values.customerId
    : t("No customer");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting || !isExpenseFormValid(values)) return;
    setSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading">{t("New expense")}</DialogTitle>
        </DialogHeader>
        <form id="new-expense-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
          <Field>
            <FieldLabel htmlFor="expense-customer">{t("Customer")}</FieldLabel>
            <Select
              value={values.customerId || "none"}
              onValueChange={(customerId) =>
                setValues((prev) => ({
                  ...prev,
                  customerId: customerId && customerId !== "none" ? customerId : "",
                }))
              }
            >
              <SelectTrigger id="expense-customer">
                <SelectValue>{customerLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("No customer")}</SelectItem>
                {(customers?.items ?? []).map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <ExpenseFormFields
            values={values}
            onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
          />
        </form>
        <DialogFooter>
          <ButtonSaveDemo
            type="submit"
            form="new-expense-form"
            disabled={!isExpenseFormValid(values)}
            loading={submitting}
          >
            {t("Create expense")}
          </ButtonSaveDemo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default NewExpenseDialog;
