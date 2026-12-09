"use client";

import { memo, useCallback, type Dispatch, type SetStateAction } from "react";
import { useTranslation } from "react-i18next";

import { Input } from "@/components/ui/input";
import { CountrySelect } from "@/components/shared/CountrySelect";
import { CompanyAutocomplete } from "@/views/workspace/company-autocomplete";
import { CustomerSourceSelect } from "./customer-source-select";
import { CustomerTypeSelect } from "./customer-type-select";
import { ContactPersonSection } from "./contact-person-section";
import type { CustomerInput } from "./new-customer-types";

/**
 * 客户表单字段区：客户列表「新建客户」弹窗与事项详情「新建客户」表单共用同一份实现。
 * dialog 保留步骤编号与副标题；inline 去掉编号、副标题与缩进，扁平铺进事项详情同框。
 */
type Layout = "dialog" | "inline";

function StepHeading({ number, title, subtitle, inline }: { number: string; title: string; subtitle: string; inline: boolean }) {
  if (inline) {
    return <h3 className="text-sm font-semibold text-foreground">{title}</h3>;
  }
  return (
    <div className="flex items-center gap-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-foreground">
        {number}
      </span>
      <div>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

function Field({ id, label, placeholder, value, onChange }: { id: string; label: string; placeholder?: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-foreground">{label}</label>
      <Input id={id} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

/** 联系人区是重型子树（Tabs + 多张名片 + 上传/日期/社交账号），用 memo 隔离。 */
const ContactsSection = memo(function ContactsSection({
  contacts, onChange, t, inline,
}: {
  contacts: CustomerInput["contacts"];
  onChange: (contacts: CustomerInput["contacts"]) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  inline: boolean;
}) {
  return (
    <div className="border-t border-border pt-6">
      <StepHeading number="2" title={t("Contact information ({{n}})", { n: contacts.length })} subtitle={t("Complete contact details")} inline={inline} />
      <div className={inline ? "mt-4" : "ml-14 mt-6"}>
        <ContactPersonSection contacts={contacts} onChange={onChange} />
      </div>
    </div>
  );
});

export function CustomerFormFields({
  form, setForm, layout = "dialog",
}: {
  form: CustomerInput;
  setForm: Dispatch<SetStateAction<CustomerInput>>;
  layout?: Layout;
}) {
  const { t } = useTranslation();
  const inline = layout === "inline";

  const setCompany = useCallback((key: keyof Omit<CustomerInput, "contacts">, value: string) =>
    setForm((prev) => (prev[key] === value ? prev : { ...prev, [key]: value })), [setForm]);

  const handleContactsChange = useCallback((contacts: CustomerInput["contacts"]) =>
    setForm((prev) => ({ ...prev, contacts })), [setForm]);

  return (
    <>
      <div>
        <StepHeading number="1" title={t("Company information")} subtitle={t("Create company or select existing")} inline={inline} />
        <div className={inline ? "mt-4 space-y-5" : "ml-14 mt-6 space-y-5"}>
          <div className={inline ? "grid gap-5 sm:grid-cols-2" : "grid grid-cols-2 gap-5"}>
            <div>
              <label htmlFor="company-name" className="mb-2 block text-sm font-medium text-foreground">{t("Company name")}</label>
              <CompanyAutocomplete
                value={form.name}
                openOnFocus={false}
                placeholder={t("Company name")}
                onChange={(name) => setCompany("name", name)}
                onPick={(company) => setForm((prev) => ({
                  ...prev,
                  name: company.name,
                  website: company.website ?? "",
                  country: company.country ?? "",
                  source: company.source ?? "",
                }))}
              />
            </div>
            <div>
              <label htmlFor="company-country" className="mb-2 block text-sm font-medium text-foreground">{t("Country or Region")}</label>
              <CountrySelect
                id="company-country"
                value={form.country}
                onChange={(value) => setCompany("country", value)}
                placeholder={t("Select")}
              />
            </div>
          </div>
          <div className={inline ? "grid gap-5 sm:grid-cols-2" : "grid grid-cols-2 gap-5"}>
            <div>
              <label htmlFor="company-type" className="mb-2 block text-sm font-medium text-foreground">{t("Customer type")}</label>
              <CustomerTypeSelect
                id="company-type"
                value={form.customerType}
                onChange={(value) => setCompany("customerType", value)}
                placeholder={t("Select")}
              />
            </div>
            <div>
              <label htmlFor="company-source" className="mb-2 block text-sm font-medium text-foreground">{t("Customer source")}</label>
              <CustomerSourceSelect
                id="company-source"
                value={form.source}
                onChange={(value) => setCompany("source", value)}
                placeholder={t("Select")}
              />
            </div>
          </div>
          <Field id="company-website" label={t("Website")} placeholder="https://" value={form.website} onChange={(value) => setCompany("website", value)} />
          <div className={inline ? "grid gap-5 sm:grid-cols-2" : "grid grid-cols-2 gap-5"}>
            <Field id="company-payer-name" label={t("Payer")} value={form.payerName} onChange={(value) => setCompany("payerName", value)} />
            <Field id="company-payer-bank" label={t("Payer bank")} value={form.payerBank} onChange={(value) => setCompany("payerBank", value)} />
          </div>
          <Field id="company-payer-account" label={t("Payer account")} value={form.payerAccount} onChange={(value) => setCompany("payerAccount", value)} />
        </div>
      </div>

      <ContactsSection contacts={form.contacts} onChange={handleContactsChange} t={t} inline={inline} />
    </>
  );
}

export default CustomerFormFields;
