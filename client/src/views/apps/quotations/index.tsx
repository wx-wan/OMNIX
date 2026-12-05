"use client";

import { Fragment, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Columns3, FileText, List, ListFilter, MoreHorizontal, Search } from "lucide-react";

import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { formatCurrency } from "@/components/ui/input-number";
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
  autoFillWeightRates,
  calculateQuotation,
  defaultQuotationValues,
  type QuotationMode,
} from "@/api/quotations/calculation";
import {
  createQuotation,
  removeQuotation,
  useQuotations,
  type QuotationRecord,
} from "@/api/quotations/use-quotations";
import { useCostModel } from "@/api/settings/use-cost-model";
import { NewQuotationDialog } from "./new-quotation-dialog";

const TITLE_W = "w-48 min-w-48";
const COLUMNS = [
  { label: "Quotation", w: TITLE_W },
  { label: "Process", w: "w-28" },
  { label: "Customer", w: "w-32" },
  { label: "Project No.", w: "w-32" },
  { label: "Weight", w: "w-24" },
  { label: "Total cost", w: "w-32" },
  { label: "Ex-tax price", w: "w-32" },
  { label: "Updated", w: "w-32" },
];
const MODES: QuotationMode[] = ["vinyl", "injection"];

const money = (value?: number | null) => (value == null ? "—" : formatCurrency(value));
const compactDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-CA") : "—";

export default function QuotationsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const { quotations, isLoading, mutate } = useQuotations();
  const { costModel } = useCostModel();

  const view = params.get("view") ?? "List";
  const query = params.get("q") ?? "";
  const modeFilter = params.get("mode") ?? "";

  const setParam = (key: string, value?: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...quotations]
      .filter((row) => {
        if (modeFilter && row.calculation?.mode !== modeFilter) return false;
        if (!q) return true;
        const haystack = [
          row.number,
          row.projectNo,
          row.customerName,
          row.calculation?.productName,
        ].filter(Boolean).join(" ").toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [quotations, query, modeFilter]);

  const groups = [
    ...MODES.map((mode) => ({
      key: mode,
      label: t(mode === "vinyl" ? "Vinyl" : "Injection"),
      items: list.filter((row) => row.calculation?.mode === mode),
    })),
    {
      key: "legacy",
      label: t("Unspecified"),
      items: list.filter((row) => row.calculation?.mode !== "vinyl" && row.calculation?.mode !== "injection"),
    },
  ].filter((group) => group.items.length > 0);

  const create = async (values: { productName: string; mode: QuotationMode; customerId: string }) => {
    const base = autoFillWeightRates(
      {
        ...defaultQuotationValues(costModel),
        productName: values.productName,
        mode: values.mode,
        customerId: values.customerId,
      },
      costModel,
    );
    const result = calculateQuotation(base, costModel);
    const created = await createQuotation({
      customerId: values.customerId || null,
      calculation: { ...base, ...result, customerId: values.customerId },
      amount: result.exTaxPrice,
      notes: values.productName,
    });
    setCreating(false);
    await mutate();
    navigate(`/apps/quotations/${created.id}`);
  };

  const rowActions = (row: QuotationRecord) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Actions for ${row.number}`}
        className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[min(var(--radius-md),12px)] text-muted-foreground hover:bg-muted hover:text-foreground data-popup-open:bg-muted"
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onClick={() => navigate(`/apps/quotations/${row.id}`)}>
          <FileText />
          {t("Open")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            void removeQuotation(row.id)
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
      title={t("Quotations")}
      count={t("N quotations", { n: list.length })}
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
                    <p className="text-xs font-medium">{t("Process mode")}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {MODES.map((mode) => {
                        const active = modeFilter === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setParam("mode", active ? undefined : mode)}
                            className={
                              active
                                ? "cursor-pointer rounded-full bg-blue-500/10 px-2 py-0.5 text-xs text-blue-500"
                                : "cursor-pointer rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                            }
                          >
                            {t(mode === "vinyl" ? "Vinyl" : "Injection")}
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
                  placeholder={t("Search quotations...")}
                  className="h-8 w-44 rounded-lg border border-border bg-background px-2 text-xs outline-none"
                />
              ) : null}
            </div>
            <PmsNewButton label={t("New quotation")} onClick={() => setCreating(true)} />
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
                    to={`/apps/quotations/${row.id}`}
                    className="flex flex-col gap-2 rounded-xl bg-card p-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{row.calculation?.productName ?? row.number}</span>
                      <span className="shrink-0 rounded-full bg-blue-500/10 px-2 text-[11px] text-blue-500">
                        {money(row.amount)}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {row.projectNo ?? "—"} · {row.number} · {row.customerName ?? "—"}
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
                    title={row.calculation?.productName ?? row.number}
                    titleW={TITLE_W}
                    description={`${row.projectNo ?? "—"} · ${row.number} · ${row.customerName ?? "—"}`}
                    href={`/apps/quotations/${row.id}`}
                    actions={rowActions(row)}
                    cells={
                      <Fragment>
                        <PmsCell w="w-28">
                          {t(
                            row.calculation?.mode === "injection"
                              ? "Injection"
                              : row.calculation?.mode === "vinyl"
                                ? "Vinyl"
                                : "Unspecified",
                          )}
                        </PmsCell>
                        <PmsCell w="w-32">{row.customerName ?? "—"}</PmsCell>
                        <PmsCell w="w-32">{row.projectNo ?? "—"}</PmsCell>
                        <PmsCell w="w-24">
                          {row.calculation?.weight ? `${row.calculation.weight}g` : "—"}
                        </PmsCell>
                        <PmsCell w="w-32">{money(row.calculation?.totalCost as number | undefined)}</PmsCell>
                        <PmsCell w="w-32">{money(row.amount)}</PmsCell>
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
      <NewQuotationDialog
        open={creating}
        onOpenChange={setCreating}
        onSubmit={(values) => create(values)}
      />
    </PmsPage>
  );
}
