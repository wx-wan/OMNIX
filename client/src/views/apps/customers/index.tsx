"use client";

import { useMemo, useState } from "react";
import { useSWRConfig } from "swr";
import { useTranslation } from "react-i18next";
import {
  Building2,
  CheckCircle2,
  Download,
  ListFilter,
  MoreHorizontal,
  Search,
  SlidersHorizontal,
  Target,
  UserMinus,
  UserRound,
} from "lucide-react";

import { useUsers } from "@/api/auth/use-users";
import { customerOps, useCustomerList, type Customer } from "@/api/customers/use-customers";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { CountryFlag } from "@/components/shared/CountryFlag";
import { countryCodeFromName } from "@/components/shared/CountrySelect";
import { ModuleShell } from "@/components/shared/module-shell";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CustomerSourceIcon } from "@/components/contacts/customer-source-select";
import { CustomerTypeIcon } from "@/components/contacts/customer-type-select";
import { avatarSrc } from "@/views/apps/shared";
import {
  PmsAvatar,
  PmsCard,
  PmsCell,
  PmsDate,
  PmsGroup,
  PmsHeader,
  PmsIconButton,
  PmsNewButton,
  PmsPopover,
  PmsRow,
  type PmsColumn,
} from "../../workspace/pms";
import { customerDate, customerWebsiteHref } from "./customer-adapter";
import { customerStage, useCustomerOwners } from "./customer-shared";
import { CustomerFormDialog } from "./customer-form-dialog";

const TITLE_W = "w-64 min-w-64";
const COLUMN_MENU = [
  "Country", "CustomerType", "Source", "Website", "PrimaryContact", "Owner", "DealAmount", "Followup",
] as const;
type ColumnLabel = (typeof COLUMN_MENU)[number];

const COLUMN_WIDTH: Record<ColumnLabel, string> = {
  Country: "w-32",
  CustomerType: "w-36",
  Source: "w-32",
  Website: "w-48",
  PrimaryContact: "w-40",
  Owner: "w-32",
  DealAmount: "w-36",
  Followup: "w-40",
};

const columnLabel = (label: ColumnLabel) => ({
  Country: "Country or Region",
  CustomerType: "Customer type",
  Source: "Customer source",
  Website: "Website",
  PrimaryContact: "Primary contact",
  Owner: "Owner",
  DealAmount: "Total deal amount",
  Followup: "Recent follow-up",
}[label]);

const dealAmount = (row: Customer) =>
  (row.deals ?? []).reduce((sum, deal) => sum + (Number(deal.amount ?? 0) || 0), 0);

const primaryContact = (row: Customer) => {
  const contact = row.contacts?.find((item) => item.isPrimary) ?? row.contacts?.[0];
  return contact?.nickname || contact?.name || "—";
};

const needsFollowup = (row: Customer) => {
  if (!row.nextRecycleAt) return false;
  return new Date(row.nextRecycleAt).getTime() - Date.now() <= 7 * 24 * 60 * 60 * 1000;
};

const inMonth = (value: string | null, date: Date, offset = 0) => {
  if (!value) return false;
  const parsed = new Date(value);
  const target = new Date(date.getFullYear(), date.getMonth() + offset, 1);
  return parsed.getFullYear() === target.getFullYear() && parsed.getMonth() === target.getMonth();
};

function RadioFilter({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-foreground">{title}</p>
      {options.map((option) => (
        <label key={option.value} className="flex cursor-pointer items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="truncate">{option.label}</span>
          <input
            type="radio"
            name={title}
            className="accent-foreground"
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
        </label>
      ))}
    </div>
  );
}

const CustomersApp = () => {
  const { t } = useTranslation();
  const { mutate } = useSWRConfig();
  const { ownerName } = useCustomerOwners();
  const { users } = useUsers();
  const [view, setView] = useState<"all" | "mine" | "public" | "followup">("all");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [stage, setStage] = useState("");
  const [industry, setIndustry] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [hidden, setHidden] = useState<ColumnLabel[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);

  const pool = view === "public" ? "public" : view === "mine" ? "private" : undefined;
  const { data, isLoading } = useCustomerList(query, page, pageSize, pool, { stage, ownerId, industry });
  const { data: statsAll } = useCustomerList("", 1, 100);
  const { data: statsPrivate } = useCustomerList("", 1, 100, "private");

  const allRows = statsAll?.items ?? [];
  const stats = useMemo(() => {
    const now = new Date();
    const won = allRows.filter((row) => /成交|won|signed/.test(customerStage(row).toLowerCase())).length;
    const potential = allRows.filter((row) => /潜在|潜客|potential|lead/.test(customerStage(row).toLowerCase())).length;
    const lost = allRows.filter((row) => /流失|lost|churn/.test(customerStage(row).toLowerCase())).length;
    const addedThisMonth = allRows.filter((row) => inMonth(row.createdAt, now)).length;
    const addedLastMonth = allRows.filter((row) => inMonth(row.createdAt, now, -1)).length;
    return {
      total: statsAll?.total ?? 0,
      mine: statsPrivate?.total ?? 0,
      won,
      potential,
      lost,
      followup: allRows.filter(needsFollowup).length,
      newDelta: addedThisMonth - addedLastMonth,
      lostThisMonth: allRows.filter((row) => /流失|lost|churn/.test(customerStage(row).toLowerCase()) && inMonth(row.updatedAt, now)).length,
    };
  }, [statsAll, statsPrivate, allRows]);

  const rows = useMemo(() => {
    const items = data?.items ?? [];
    return view === "followup" ? items.filter(needsFollowup) : items;
  }, [data, view]);

  const groups = useMemo(() => {
    const map = new Map<string, Customer[]>();
    rows.forEach((row) => {
      const key = customerStage(row);
      map.set(key, [...(map.get(key) ?? []), row]);
    });
    return [...map.entries()];
  }, [rows]);

  const industries = useMemo(() => [...new Set(allRows.map((row) => row.industry).filter(Boolean))] as string[], [allRows]);
  const stages = useMemo(() => [...new Set(allRows.map(customerStage).filter((value) => value !== "—"))], [allRows]);
  const visible = (label: ColumnLabel) => !hidden.includes(label);
  const columns: PmsColumn[] = [
    { label: "Company name", w: TITLE_W },
    ...COLUMN_MENU.filter(visible).map((label) => ({ label: columnLabel(label), w: COLUMN_WIDTH[label] })),
  ];
  const columnsMenu = (
    <DropdownMenuContent align="end" className="min-w-40">
      <DropdownMenuGroup>
        <DropdownMenuLabel>{t("Columns")}</DropdownMenuLabel>
        {COLUMN_MENU.map((label) => (
          <DropdownMenuCheckboxItem
            key={label}
            checked={visible(label)}
            onCheckedChange={(checked) => setHidden((prev) => checked ? prev.filter((item) => item !== label) : [...prev, label])}
          >
            {t(columnLabel(label))}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuGroup>
    </DropdownMenuContent>
  );

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));
  const refresh = () => mutate((key) => typeof key === "string" && key.startsWith("/api/customers"));
  const resetPage = () => setPage(1);
  const openCreate = () => { setEditing(null); setCreateOpen(true); };
  const openEdit = (row: Customer) => { setEditing(row); setCreateOpen(true); };
  const run = (fn: () => Promise<unknown>, success: string) => {
    void (async () => {
      try { await fn(); toast.success(success); refresh(); }
      catch (error) { toast.error((error as Error).message || t("Operation failed")); }
    })();
  };
  const toolbar = (
    <>
      <div className="flex flex-wrap items-center gap-1">
        <PmsPopover icon={ListFilter} label={t("Filters")}>
          <div className="space-y-4">
            <RadioFilter
              title={t("Customer status")}
              value={stage}
              options={[{ value: "", label: t("Any status") }, ...stages.map((value) => ({ value, label: value }))]}
              onChange={(value) => { setStage(value); resetPage(); }}
            />
            <RadioFilter
              title={t("Industry")}
              value={industry}
              options={[{ value: "", label: t("Any industry") }, ...industries.map((value) => ({ value, label: value }))]}
              onChange={(value) => { setIndustry(value); resetPage(); }}
            />
            <RadioFilter
              title={t("Owner")}
              value={ownerId}
              options={[{ value: "", label: t("Any owner") }, ...users.map((user) => ({ value: user.id, label: user.name }))]}
              onChange={(value) => { setOwnerId(value); resetPage(); }}
            />
          </div>
        </PmsPopover>
        <PmsIconButton icon={UserRound} label={t("Public customers")} active={view === "public"} onClick={() => { setView(view === "public" ? "all" : "public"); resetPage(); }} />
        <PmsIconButton icon={Search} label={t("Search")} active={searchOpen} onClick={() => setSearchOpen((value) => !value)} />
        <PmsPopover icon={SlidersHorizontal} label={t("View options")}>
          <label className="flex cursor-pointer items-center justify-between text-xs">
            {t("Needs follow-up")}
            <input
              type="checkbox"
              checked={view === "followup"}
              onChange={(event) => { setView(event.target.checked ? "followup" : "all"); resetPage(); }}
            />
          </label>
        </PmsPopover>
        {searchOpen ? (
          <input
            autoFocus
            value={query}
            onChange={(event) => { setQuery(event.target.value); resetPage(); }}
            placeholder={t("Search customers")}
            className="h-8 w-44 rounded-lg border border-border bg-background px-2 text-xs outline-none"
          />
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <PmsNewButton label={t("Import customers")} icon={Download} onClick={() => toast.info(t("Import customers") + ": " + t("Coming soon"))} />
        <PmsNewButton label={t("New customer")} onClick={openCreate} />
      </div>
    </>
  );

  return (
    <ModuleShell title={t("Customers")} count={t("N customers", { n: stats.total })}>
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: t("Total customers"), value: stats.total, icon: Building2,
              note: t("Added {{n}} vs last month", { n: stats.newDelta >= 0 ? `+${stats.newDelta}` : String(stats.newDelta) }),
            },
            { label: t("Won customers"), value: stats.won, icon: CheckCircle2, note: t("Signed and stable") },
            { label: t("Potential customers"), value: stats.potential, icon: Target, note: t("N customers awaiting follow-up", { n: stats.followup }) },
            { label: t("Lost customers"), value: stats.lost, icon: UserMinus, note: t("Lost this month", { n: stats.lostThisMonth }) },
          ].map(({ label, value, icon: Icon, note }) => (
            <Card key={label} className="gap-0 rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">{label}</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums tracking-[-0.02em]">{value}</p>
                </div>
                <Icon className="size-4 shrink-0 text-muted-foreground" />
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">{note}</p>
            </Card>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 border-b">
          {([
            { value: "all", label: t("All customers"), count: stats.total },
            { value: "mine", label: t("My customers"), count: stats.mine },
            { value: "followup", label: t("Needs follow-up"), count: stats.followup },
          ] as const).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => { setView(tab.value); resetPage(); }}
              className={`flex items-center gap-1 rounded-t-md border-b-2 px-3 py-2 text-sm ${view === tab.value ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {tab.label}<span className="text-xs">({tab.count})</span>
            </button>
          ))}
        </div>

        <PmsCard toolbar={toolbar}>
        <PmsHeader columns={columns} columnsMenu={columnsMenu} titleW={TITLE_W} showIconSlot={false} />
        {isLoading ? (
          <div className="px-3 py-10"><Loading className="min-h-16" /></div>
        ) : groups.length ? groups.map(([group, items]) => (
          <PmsGroup
            key={group}
            label={group}
            count={items.length}
            collapsed={collapsed.includes(group)}
            onToggle={() => setCollapsed((prev) => prev.includes(group) ? prev.filter((x) => x !== group) : [...prev, group])}
          >
            {items.map((row) => {
              const owner = users.find((user) => user.id === row.ownerId);
              const countryCode = countryCodeFromName(row.country);
              return (
                <PmsRow
                  key={row.id}
                  title={row.name}
                  description={row.customerNo}
                  href={`/apps/customers/${row.id}`}
                  titleW={TITLE_W}
                  showIconSlot={false}
                  cells={
                    <>
                      {COLUMN_MENU.filter(visible).map((label) => {
                        if (label === "Country") return (
                          <PmsCell key={label} w={COLUMN_WIDTH[label]}>
                            <div className="flex min-w-0 items-center gap-1.5">
                              {countryCode ? (
                                <span className="flex size-4 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
                                  <CountryFlag countryCode={countryCode} />
                                </span>
                              ) : null}
                              <span className="truncate text-sm">{row.country || "—"}</span>
                            </div>
                          </PmsCell>
                        );
                        if (label === "CustomerType") return (
                          <PmsCell key={label} w={COLUMN_WIDTH[label]}>
                            <div className="flex min-w-0 items-center gap-1.5">
                              <CustomerTypeIcon value={row.customerType} className="size-5" />
                              <span className="truncate text-sm">{row.customerType || "—"}</span>
                            </div>
                          </PmsCell>
                        );
                        if (label === "Source") return (
                          <PmsCell key={label} w={COLUMN_WIDTH[label]}>
                            <div className="flex min-w-0 items-center gap-1.5">
                              <CustomerSourceIcon value={row.source} className="size-5" />
                              <span className="truncate text-sm">{row.source || "—"}</span>
                            </div>
                          </PmsCell>
                        );
                        if (label === "Website") return (
                          <PmsCell key={label} w={COLUMN_WIDTH[label]}>
                            {row.website ? (
                              <a href={customerWebsiteHref(row.website)} target="_blank" rel="noreferrer" className="block truncate text-sm text-foreground hover:underline">
                                {row.website}
                              </a>
                            ) : <span className="text-sm text-muted-foreground">—</span>}
                          </PmsCell>
                        );
                        if (label === "PrimaryContact") return (
                          <PmsCell key={label} w={COLUMN_WIDTH[label]}><span className="block truncate text-sm">{primaryContact(row)}</span></PmsCell>
                        );
                        if (label === "Owner") return (
                          <PmsCell key={label} w={COLUMN_WIDTH[label]}>
                            <div className="flex min-w-0 items-center gap-2">
                              <PmsAvatar name={ownerName(row.ownerId)} avatar={owner?.avatarUrl ? avatarSrc(owner.avatarUrl) : undefined} size={6} />
                              <span className="truncate text-sm">{ownerName(row.ownerId)}</span>
                            </div>
                          </PmsCell>
                        );
                        if (label === "DealAmount") return (
                          <PmsCell key={label} w={COLUMN_WIDTH[label]}><span className="block truncate text-sm tabular-nums">¥ {dealAmount(row).toLocaleString()}</span></PmsCell>
                        );
                        return (
                          <PmsCell key={label} w={COLUMN_WIDTH[label]}><PmsDate text={customerDate(row.lastEffectiveFollowupAt)} /></PmsCell>
                        );
                      })}
                    </>
                  }
                  actions={
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label={`Actions for ${row.name}`}
                        render={<button type="button" className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[min(var(--radius-md),12px)] text-muted-foreground hover:bg-muted hover:text-foreground" />}
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(row)}>{t("Edit")}</DropdownMenuItem>
                        {row.pool === "public" ? <DropdownMenuItem onClick={() => run(() => customerOps.setPool(row.id, "private"), t("Claimed"))}>{t("Claim")}</DropdownMenuItem> : null}
                        {row.pool === "private" ? <DropdownMenuItem onClick={() => run(() => customerOps.setPool(row.id, "public"), t("Released"))}>{t("Release")}</DropdownMenuItem> : null}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => run(() => customerOps.remove(row.id), t("Deleted"))}>{t("Delete")}</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  }
                />
              );
            })}
          </PmsGroup>
        )) : (
          <div className="px-3 py-10 text-center text-sm text-muted-foreground">{t("No customers")}</div>
        )}
      </PmsCard>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>{t("Needs follow-up")}: {stats.followup}</span>
        <div className="flex items-center gap-2">
          <span>{t("Rows per page")}</span>
          <select
            value={pageSize}
            onChange={(event) => { setPageSize(Number(event.target.value) || 10); resetPage(); }}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
          <span>{page} / {totalPages}</span>
          <button type="button" className="h-8 rounded-md border px-2 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>‹</button>
          <button type="button" className="h-8 rounded-md border px-2 disabled:opacity-50" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>›</button>
        </div>
      </div>
      </div>

      <CustomerFormDialog open={createOpen} onOpenChange={setCreateOpen} editing={editing} onSaved={() => { setEditing(null); refresh(); }} />
    </ModuleShell>
  );
};

export default CustomersApp;
