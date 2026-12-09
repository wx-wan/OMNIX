import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCustomerList } from "@/api/customers/use-customers";
import type { QuotationMode } from "@/api/quotations/calculation";

export type NewQuotationValues = {
  productName: string;
  mode: QuotationMode;
  customerId: string;
};

export function NewQuotationDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: NewQuotationValues) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState<NewQuotationValues>({ productName: "", mode: "vinyl", customerId: "" });
  const [submitting, setSubmitting] = useState(false);
  const { data: customers } = useCustomerList("", 1, 100);
  const modeLabel = values.mode === "vinyl" ? t("Vinyl") : t("Injection");
  const customerLabel = values.customerId
    ? customers?.items.find((customer) => customer.id === values.customerId)?.name ?? values.customerId
    : t("No customer");

  useEffect(() => {
    if (open) {
      setValues({ productName: "", mode: "vinyl", customerId: "" });
      setSubmitting(false);
    }
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const name = values.productName.trim();
    if (!name || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ ...values, productName: name });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">{t("New quotation")}</DialogTitle>
        </DialogHeader>
        <form id="new-quotation-form" onSubmit={(event) => void submit(event)}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="quotation-product">{t("Product name")}</FieldLabel>
              <Input
                id="quotation-product"
                value={values.productName}
                onChange={(event) => setValues((prev) => ({ ...prev, productName: event.target.value }))}
                placeholder={t("e.g. Vinyl toy")}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="quotation-mode">{t("Process mode")}</FieldLabel>
              <Select
                value={values.mode}
                onValueChange={(mode) => setValues((prev) => ({ ...prev, mode: mode as QuotationMode }))}
              >
                <SelectTrigger id="quotation-mode">
                  <SelectValue>{modeLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vinyl">{t("Vinyl")}</SelectItem>
                  <SelectItem value="injection">{t("Injection")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="quotation-customer">{t("Customer")}</FieldLabel>
              <Select
                value={values.customerId || "none"}
                onValueChange={(customerId) =>
                  setValues((prev) => ({
                    ...prev,
                    customerId: customerId && customerId !== "none" ? customerId : "",
                  }))
                }
              >
                <SelectTrigger id="quotation-customer">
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
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{t("Cancel")}</DialogClose>
          <Button type="submit" form="new-quotation-form" disabled={submitting || !values.productName.trim()}>
            {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("Create quotation")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
