"use client";

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Award,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Hand,
  MoreHorizontal,
  Pencil,
  Trash2,
  Undo2,
} from "lucide-react";

import type { Customer } from "@/api/customers/use-customers";
import type { MemberUser } from "@/api/auth/use-users";
import { CustomerSourceIcon } from "@/components/contacts/customer-source-select";
import { ContactInfoTabs } from "@/components/contacts/contact-info-tabs";
import { CountryFlag } from "@/components/shared/CountryFlag";
import { countryCodeFromName } from "@/components/shared/CountrySelect";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { avatarSrc } from "@/views/apps/shared";
import { customerDate, customerWebsiteHref, toCustomerInput } from "./customer-adapter";
import { CustomerTagBadge } from "./customer-shared";

export function CustomerDetail({
  customer,
  owner,
  ownerName,
  onEdit,
  onClaim,
  onRelease,
  onDelete,
}: {
  customer: Customer | null;
  owner: (id?: string | null) => MemberUser | undefined;
  ownerName: (id?: string | null) => string;
  onEdit: (customer: Customer) => void;
  onClaim: (id: string) => void;
  onRelease: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  const contacts = useMemo(() => (customer ? toCustomerInput(customer).contacts : []), [customer]);
  if (!customer) {
    return <div className="p-8 text-sm text-muted-foreground">{t("Select a contact")}</div>;
  }
  const countryCode = countryCodeFromName(customer.country);
  const websiteHref = customer.website ? customerWebsiteHref(customer.website) : null;
  const ownerUser = owner(customer.ownerId);

  return (
    <div className="space-y-8 px-6 py-5">
      <div className="flex flex-col gap-6 @[560px]:flex-row @[560px]:items-start @[560px]:justify-between @[560px]:gap-8">
        <div className="min-w-0 flex-1">
          <h4 className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground">{customer.name}</h4>
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>{t("Customer number")}: {customer.customerNo}</span>
            {customer.country ? (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="text-border">·</span>
                {countryCode ? (
                  <span className="flex size-4 items-center justify-center overflow-hidden rounded-full bg-muted">
                    <CountryFlag countryCode={countryCode} />
                  </span>
                ) : null}
                {customer.country}
              </span>
            ) : null}
            {customer.source ? (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="text-border">·</span>
                <CustomerSourceIcon value={customer.source} className="size-4" />
                {customer.source}
              </span>
            ) : null}
          </div>
          {websiteHref ? (
            <a
              href={websiteHref}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <span className="truncate">{customer.website}</span>
              <ExternalLink className="size-3.5 shrink-0" />
            </a>
          ) : null}
          {customer.tags.length ? (
            <div className="mt-4 flex flex-wrap gap-2">{customer.tags.map((tag, i) => <CustomerTagBadge key={`${tag}-${i}`}>{tag}</CustomerTagBadge>)}</div>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 @[560px]:w-[300px] @[560px]:shrink-0 @[560px]:grid-cols-3 @[560px]:gap-5">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <CalendarClock className="size-3.5 shrink-0" />{t("Recent follow-up")}
            </p>
            <p className="mt-1.5 truncate text-sm font-semibold text-foreground">{customerDate(customer.lastEffectiveFollowupAt)}</p>
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <Award className="size-3.5 shrink-0" />{t("Customer grade")}
            </p>
            <p className="mt-1.5 truncate text-sm font-semibold text-foreground">{customer.level || "-"}</p>
          </div>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-medium text-muted-foreground">{t("Owner")}</p>
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={t("Actions")} className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
                  <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => onEdit(customer)}><Pencil />{t("Edit")}</DropdownMenuItem>
                  {customer.pool === "public" ? <DropdownMenuItem onClick={() => onClaim(customer.id)}><Hand />{t("Claim")}</DropdownMenuItem> : null}
                  {customer.pool === "private" ? <DropdownMenuItem onClick={() => onRelease(customer.id)}><Undo2 />{t("Release")}</DropdownMenuItem> : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => onDelete(customer.id)}><Trash2 />{t("Delete")}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
              <Avatar className="size-5 shrink-0">
                {ownerUser?.avatarUrl ? <AvatarImage src={avatarSrc(ownerUser.avatarUrl)} alt="" /> : null}
                <AvatarFallback className="text-[9px]">{ownerName(customer.ownerId).slice(0, 1).toUpperCase()}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 truncate text-sm font-semibold text-foreground">{ownerName(customer.ownerId)}</span>
            </div>
          </div>
        </div>
      </div>
      <section>
        <h4 className="text-base font-semibold">{t("Contacts")}（{customer.contacts?.length ?? 0}）</h4>
        <div className="mt-3">
          {customer.contacts?.length ? (
            <ContactInfoTabs contacts={contacts} mode="readonly" />
          ) : <p className="rounded-xl border px-4 py-3 text-sm text-muted-foreground">{t("No contacts")}</p>}
        </div>
      </section>
      <section>
        <h4 className="flex items-center gap-2 text-base font-semibold"><CheckCircle2 className="h-4 w-4" />{t("Bound projects", { n: customer.deals?.length ?? 0 })}</h4>
        <div className="mt-3 divide-y rounded-xl border">
          {customer.deals?.length ? customer.deals.map((deal) => <div key={deal.id} className="px-4 py-3 text-sm">{deal.title}</div>) : <p className="px-4 py-3 text-sm text-muted-foreground">{t("No bound projects")}</p>}
        </div>
      </section>
    </div>
  );
}
