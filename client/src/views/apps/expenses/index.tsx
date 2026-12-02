"use client";

import { Fragment, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Columns3, FileText, List, ListFilter, MoreHorizontal, Search } from "lucide-react";

import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  PmsCard,
  PmsCell,
  PmsGroup,
  PmsHeader,
  PmsIconButton,
  PmsNewButton,
  PmsPage,
  PmsPopover,
  PmsRow,
  PmsSegmented,
} from "../../workspace/pms";
import {
  createExpense,
  removeExpense,
  useExpenses,
  type ExpenseRecord,
} from "@/api/expenses/use-expenses";
import {
  buildExpenseInput,
  EXPENSE_STATUSES,
  statusLabelKey,
} from "../../workspace/expense-item-form";
import { NewExpenseDialog, type NewExpenseValues } from "./new-expense-dialog";

const TITLE_W = "w-48 min-w-48";
const COLUMNS = [
  { label: "Expense", w: TITLE_W },
  { label: "Transaction no.", w: "w-40" },
  { label: "Customer", w: "w-32" },
  { label: "Project No.", w: "w-32" },
  { label: "Remittance amount", w: "w-32" },
  { label: "Received amount", w: "w-32" },
  { label: "Status", w: "w-28" },
  { label: "Received date", w: "w-32" },
  { label: "Updated", w: "w-32" },
];

const money = (value: number | null, currencyCode: string) =>
  value == null
    ? "—"
    : `${currencyCode} ${value.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

const compactDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-CA") : "—";

export default function ExpensesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const { expenses, isLoading, mutate } = useExpenses();

  const view = params.get("view") ?? "List";
  const query = params.get("q") ?? "";
  const statusFilter = params.get("status") ?? "";

  const setParam = (key: string, value?: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const statusLabel = (status: string) => t(statusLabelKey(status));

  const statusClass = (status: string) =>
    status === "paid"
      ? "text-emerald-500"
      : status === "cancelled"
        ? "text-destructive"
        : "text-amber-500";

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...expenses]
      .filter((row) => {
        if (statusFilter && row.status !== statusFilter) return false;
        if (!q) return true;
        return [
          row.number,
          row.transactionNo,
          row.projectNo,
          row.customerName,
          row.payerName,
          row.payerBank,
          row.payerAccount,
          row.description,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [expenses, query, statusFilter]);

  const groups = EXPENSE_STATUSES.map((status) => ({
    key: status,
    label: statusLabel(status),
    items: list.filter((row) => row.status === status),
  })).filter((group) => group.items.length > 0);

  const create = async (values: NewExpenseValues) => {
    const created = await createExpense(
      buildExpenseInput(values, { customerId: values.customerId || null }),
    );
    setCreating(false);
    await mutate();
    navigate(`/apps/expenses/${created.id}`);
  };

  const rowActions = (row: ExpenseRecord) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Actions for ${row.number}`}
        className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[min(var(--radius-md),12px)] text-muted-foreground hover:bg-muted hover:text-foreground data-popup-open:bg-muted"
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onClick={() => navigate(`/apps/expenses/${row.id}`)}>
          <FileText />
          {t("Open")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            void removeExpense(row.id)
              .then(() => mutate())
              .then(() => toast.success(t("Deleted successfully")))
              .catch((error: Error) => toast.error(error.message))
          }
        >
          {t("Delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (isLoading) return <Loading />;

  return (
    <PmsPage
      title={t("Expenses")}
      count={t("N expenses", { n: list.length })}
      segmented={
        <PmsSegmented
          options={["Board", "List"]}
          value={view}
          onChange={(value) => setParam("view", value === "List" ? undefined : value)}
          icons={{ Board: Columns3, List }}
        />
      }
    >
      <PmsCard
        toolbar={
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1">
                <PmsPopover icon={ListFilter} label={t("Filters")}>
                  <div className="space-y-2">
                    <p className="text-xs font-medium">{t("Status")}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {EXPENSE_STATUSES.map((status) => {
                        const active = statusFilter === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setParam("status", active ? undefined : status)}
                            className={
                              active
                                ? "cursor-pointer rounded-full bg-blue-500/10 px-2 py-0.5 text-xs text-blue-500"
                                : "cursor-pointer rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                            }
                          >
                            {statusLabel(status)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </PmsPopover>
                <PmsIconButton
                  icon={Search}
                  label={t("Search")}
                  active={searchOpen}
                  onClick={() => setSearchOpen((value) => !value)}
                />
              </div>
              {searchOpen ? (
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setParam("q", event.target.value)}
                  placeholder={t("Search expenses...")}
                  className="h-8 w-44 rounded-lg border border-border bg-background px-2 text-xs outline-none"
                />
              ) : null}
            </div>
            <PmsNewButton label={t("New expense")} onClick={() => setCreating(true)} />
          </>
        }
      >
        {view === "Board" ? (
          <div className="flex w-max min-w-full items-start gap-4 p-4">
            {groups.map((group) => (
              <div key={group.key} className="flex w-72 shrink-0 flex-col gap-2 rounded-2xl border border-border p-2">
                <div className="flex items-center justify-between px-2 py-1.5 text-sm font-medium text-muted-foreground">
                  <span>{group.label}</span>
                  <span className="text-xs">{String(group.items.length).padStart(2, "0")}</span>
                </div>
                {group.items.map((row) => (
                  <Link
                    key={row.id}
                    to={`/apps/expenses/${row.id}`}
                    className="flex flex-col gap-2 rounded-xl bg-card p-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{row.number}</span>
                      <span className="shrink-0 rounded-full bg-blue-500/10 px-2 text-[11px] text-blue-500">
                        {money(row.receivedAmount, row.currencyCode)}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {row.projectNo ?? "—"} · {row.transactionNo || t("Sample fee")} · {row.customerName ?? "—"}
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <>
            <PmsHeader columns={COLUMNS} titleW={TITLE_W} showColumnsButton={false} reserveActions />
            {groups.map((group) => (
              <PmsGroup
                key={group.key}
                label={group.label}
                count={group.items.length}
                collapsed={collapsed.includes(group.key)}
                onToggle={() =>
                  setCollapsed((prev) =>
                    prev.includes(group.key) ? prev.filter((key) => key !== group.key) : [...prev, group.key]
                  )
                }
              >
                {group.items.map((row) => (
                  <PmsRow
                    key={row.id}
                    icon={<FileText className="size-4 text-blue-500" />}
                    title={row.number}
                    titleW={TITLE_W}
                    description={`${row.projectNo ?? "—"} · ${row.transactionNo || t("Sample fee")} · ${row.customerName ?? "—"}`}
                    href={`/apps/expenses/${row.id}`}
                    actions={rowActions(row)}
                    cells={
                      <Fragment>
                        <PmsCell w="w-40">{row.transactionNo ?? "—"}</PmsCell>
                        <PmsCell w="w-32">{row.customerName ?? "—"}</PmsCell>
                        <PmsCell w="w-32">{row.projectNo ?? "—"}</PmsCell>
                        <PmsCell w="w-32">{money(row.remittanceAmount, row.currencyCode)}</PmsCell>
                        <PmsCell w="w-32">{money(row.receivedAmount, row.currencyCode)}</PmsCell>
                        <PmsCell w="w-28">
                          <span className={statusClass(row.status)}>{statusLabel(row.status)}</span>
                        </PmsCell>
                        <PmsCell w="w-32">{compactDate(row.receivedAt)}</PmsCell>
                        <PmsCell w="w-32">{compactDate(row.updatedAt)}</PmsCell>
                      </Fragment>
                    }
                  />
                ))}
              </PmsGroup>
            ))}
          </>
        )}
      </PmsCard>
      <NewExpenseDialog
        open={creating}
        onOpenChange={setCreating}
        onSubmit={(values) => create(values)}
      />
    </PmsPage>
  );
}
