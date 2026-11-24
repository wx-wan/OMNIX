"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Archive,
  Ban,
  CheckSquare,
  Columns3,
  Copy,
  Download,
  List,
  ListFilter,
  MoreHorizontal,
  Package,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";

import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useUsers } from "@/api/auth/use-users";
import {
  archiveProduct,
  copyProductMaster,
  createProductMaster,
  revalidateProductMaster,
  setProductActiveStatus,
  useCategoryOptions,
  useProductMasters,
  type ProductMasterFilters,
  type ProductMasterRecord,
} from "@/api/products/product-master";
import {
  ACTIVE_STATUSES,
  ACTIVE_STATUS_LABELS,
  ACTIVE_STATUS_TONE,
  AUDIENCES,
  AUDIENCE_LABELS,
  BOARD_TONES,
  COLUMNS,
  COLUMN_MENU,
  CSV_HEADERS,
  CUSTOM_MODES,
  CUSTOM_MODE_LABELS,
  GROUP_BY,
  PENDING_TONE,
  PROCESS_KEYS,
  PROCESS_LABELS,
  SORT_BY,
  TITLE_W,
} from "./constants";
import {
  PmsCard,
  PmsCell,
  PmsGroup,
  PmsHeader,
  PmsIconButton,
  PmsNewButton,
  PmsOptionGroup,
  PmsPage,
  PmsPopover,
  PmsRow,
  PmsSegmented,
} from "../../workspace/pms";
import ProductFormDialog from "./product-form-dialog";
import { formatDate, asStringArray } from "./components/shared";

const time = (value?: string) => (value ? new Date(value).getTime() : 0);
const csvCell = (value: unknown) => {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** 轻量 CSV 解析：支持引号包裹与逗号，不引入新依赖。 */
const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
};

export default function ProductsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [searchOpen, setSearchOpen] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const setParam = (key: string, value?: string) => {
    const next = new URLSearchParams(params);
    if (value == null || value === "") next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const filters: ProductMasterFilters = useMemo(
    () => ({
      q: params.get("q") ?? undefined,
      categoryId: params.get("categoryId") ?? undefined,
      customMode: params.get("customMode") ?? undefined,
      processes: params.get("processes")?.split(",").filter(Boolean),
      audience: params.get("audience") ?? undefined,
      activeStatus: params.get("activeStatus") ?? undefined,
      ownerId: params.get("ownerId") ?? undefined,
      includeArchived: params.get("includeArchived") === "true",
    }),
    [params],
  );
  const { data: rows, isLoading, mutate } = useProductMasters(filters);
  const { data: categories } = useCategoryOptions();
  const { users } = useUsers();

  const view = params.get("view") ?? "List";
  const groupBy = params.get("groupBy") ?? "Status";
  const sortBy = params.get("sortBy") ?? "Recently updated";
  const query = params.get("q") ?? "";

  const label = (map: Record<string, string>, key?: string | null) =>
    key ? t(map[key] ?? key) : "—";
  const categoryName = (id?: string | null) =>
    categories?.find((category) => category.id === id)?.path ?? id ?? "—";
  const list = useMemo(() => {
    const out = [...(rows ?? [])];
    if (sortBy === "Name (A–Z)") out.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    else if (sortBy === "Created") out.sort((a, b) => time(b.createdAt) - time(a.createdAt));
    else if (sortBy === "Product no.")
      out.sort((a, b) => (a.productNo ?? "").localeCompare(b.productNo ?? ""));
    else out.sort((a, b) => time(b.updatedAt) - time(a.updatedAt));
    return out;
  }, [rows, sortBy]);

  const groupKeyOf = (row: ProductMasterRecord) => {
    if (groupBy === "Category") return row.categoryId ?? "—";
    if (groupBy === "Custom mode") return row.customMode ?? "—";
    if (groupBy === "Status") return row.activeStatus ?? "—";
    return "All";
  };
  const groupLabelOf = (key: string) => {
    if (key === "All") return t("All products");
    if (key === "—") return "—";
    if (groupBy === "Status") return label(ACTIVE_STATUS_LABELS, key);
    if (groupBy === "Category") return categoryName(key);
    if (groupBy === "Custom mode") return label(CUSTOM_MODE_LABELS, key);
    return key;
  };

  const groups = useMemo(() => {
    const keys = Array.from(new Set(list.map(groupKeyOf)));
    return keys.map((key) => ({
      label: groupLabelOf(key),
      items: list.filter((row) => groupKeyOf(row) === key),
    }));
    // groupLabelOf 依赖词典与分类数据，随 list / groupBy / 语言变化重算。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, groupBy, categories, i18n.language]);

  const boardColumns = useMemo(
    () =>
      ACTIVE_STATUSES.map((status, index) => ({
        key: status,
        tone: BOARD_TONES[index % BOARD_TONES.length],
        items: list.filter((row) => row.activeStatus === status),
      })),
    [list],
  );

  const visible = (column: string) => !hidden.includes(column);
  const columns = COLUMNS.filter(
    (column) => column.label === "Product" || visible(column.label),
  );
  const columnsMenu = (
    <DropdownMenuContent align="end" className="min-w-40">
      <DropdownMenuGroup>
        <DropdownMenuLabel>{t("Columns")}</DropdownMenuLabel>
        {COLUMN_MENU.map((item) => (
          <DropdownMenuCheckboxItem
            key={item}
            checked={!hidden.includes(item)}
            onCheckedChange={(checked) =>
              setHidden((prev) =>
                checked ? prev.filter((value) => value !== item) : [...prev, item],
              )
            }
          >
            {t(item)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuGroup>
    </DropdownMenuContent>
  );

  const filterCount = (
    ["q", "categoryId", "customMode", "processes", "audience", "activeStatus", "ownerId", "includeArchived"] as const
  ).filter((key) => params.get(key)).length;
  const resetFilters = () => {
    const next = new URLSearchParams(params);
    (["q", "categoryId", "customMode", "processes", "audience", "activeStatus", "ownerId", "includeArchived"] as const)
      .forEach((key) => next.delete(key));
    setParams(next, { replace: true });
  };

  const toggleSelected = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );

  const run = async (fn: () => Promise<unknown>, message = t("Saved successfully")) => {
    try {
      await fn();
      await revalidateProductMaster();
      await mutate();
      toast.success(message);
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  const exportCsv = () => {
    const lines = [
      CSV_HEADERS.join(","),
      ...list.map((row) =>
        [
          row.name ?? "",
          row.productNo ?? "",
          row.categoryId ?? "",
          row.customMode ?? "",
          asStringArray(row.processes).join("|"),
          row.audience ?? "",
          row.activeStatus ?? "",
          row.referenceMoq ?? "",
          row.referenceLeadTimeDays ?? "",
          row.description ?? "",
        ]
          .map(csvCell)
          .join(","),
      ),
    ];
    const blob = new Blob(["\ufeff" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "products.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const importCsv = async (file?: File) => {
    if (!file) return;
    const parsed = parseCsv(await file.text());
    const [header, ...dataRows] = parsed;
    if (!header?.length) return;
    const indexOf = (key: string) => header.indexOf(key);
    let created = 0;
    try {
      for (const cells of dataRows) {
        const get = (key: string) => {
          const index = indexOf(key);
          return index < 0 ? "" : (cells[index] ?? "").trim();
        };
        const name = get("name");
        const categoryId = get("categoryId");
        if (!name || !categoryId) continue;
        await createProductMaster({
          name,
          categoryId,
          modelNo: get("modelNo") || undefined,
          customMode: get("customMode") || undefined,
          processes: get("processes").split("|").filter(Boolean),
          audience: get("audience") || undefined,
          activeStatus: get("activeStatus") || "draft",
          referenceMoq: get("referenceMoq") ? Number(get("referenceMoq")) : undefined,
          referenceLeadTimeDays: get("referenceLeadTimeDays")
            ? Number(get("referenceLeadTimeDays"))
            : undefined,
          description: get("description") || undefined,
        });
        created += 1;
      }
      await revalidateProductMaster();
      await mutate();
      toast.success(t("N products imported", { n: created }));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const rowActions = (row: ProductMasterRecord) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Actions for ${row.name ?? row.productNo}`}
        className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[min(var(--radius-md),12px)] text-muted-foreground outline-none hover:bg-muted hover:text-foreground data-popup-open:bg-muted"
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          onClick={() =>
            void run(() => copyProductMaster(row.id), t("Product copied"))
          }
        >
          <Copy />
          {t("Copy product")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void run(() => setProductActiveStatus(row.id, "disabled"))}
        >
          <Ban />
          {t("Disable")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void run(() => archiveProduct(row.id, !row.archived))}
        >
          <Archive />
          {row.archived ? t("Restore") : t("Archive")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const imageOf = (row: ProductMasterRecord) => row.primaryImage?.url ?? row.image;

  if (isLoading) return <Loading />;

  return (
    <PmsPage
      title={t("Product library")}
      count={t("N products", { n: rows?.length ?? 0 })}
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
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{t("Filters")}</span>
                      {filterCount ? (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="cursor-pointer text-muted-foreground hover:text-foreground"
                        >
                          {t("Reset filters")}
                        </button>
                      ) : null}
                    </div>
                    <label className="flex cursor-pointer items-center justify-between text-xs">
                      {t("Show archived")}
                      <input
                        type="checkbox"
                        checked={filters.includeArchived === true}
                        onChange={(event) =>
                          setParam("includeArchived", event.target.checked ? "true" : undefined)
                        }
                      />
                    </label>
                    <div className="space-y-1">
                      <p className="text-xs font-medium">{t("Product category")}</p>
                      <Select
                        value={filters.categoryId || "all"}
                        onValueChange={(next) =>
                          next && setParam("categoryId", next === "all" ? undefined : next)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {(value) =>
                              value === "all"
                                ? t("All categories")
                                : (categories?.find((c) => c.id === value)?.path ?? t("All categories"))
                            }
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t("All categories")}</SelectItem>
                          {(categories ?? []).map((category) => (
                            <SelectItem key={category.id} value={category.id}>
                              {category.path}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <p className="text-xs font-medium">{t("Custom mode")}</p>
                        <Select
                          value={filters.customMode || "all"}
                          onValueChange={(next) =>
                            next && setParam("customMode", next === "all" ? undefined : next)
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {(value) =>
                                value === "all"
                                  ? t("All")
                                  : label(CUSTOM_MODE_LABELS, value as string)
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">{t("All")}</SelectItem>
                            {CUSTOM_MODES.map((mode) => (
                              <SelectItem key={mode} value={mode}>
                                {t(CUSTOM_MODE_LABELS[mode])}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium">{t("Audience")}</p>
                        <Select
                          value={filters.audience || "all"}
                          onValueChange={(next) =>
                            next && setParam("audience", next === "all" ? undefined : next)
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {(value) =>
                                value === "all"
                                  ? t("All")
                                  : label(AUDIENCE_LABELS, value as string)
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">{t("All")}</SelectItem>
                            {AUDIENCES.map((audience) => (
                              <SelectItem key={audience} value={audience}>
                                {t(AUDIENCE_LABELS[audience])}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium">{t("Product status")}</p>
                        <Select
                          value={filters.activeStatus || "all"}
                          onValueChange={(next) =>
                            next && setParam("activeStatus", next === "all" ? undefined : next)
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {(value) =>
                                value === "all"
                                  ? t("All")
                                  : label(ACTIVE_STATUS_LABELS, value as string)
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">{t("All")}</SelectItem>
                            {ACTIVE_STATUSES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {t(ACTIVE_STATUS_LABELS[status])}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium">{t("Owner")}</p>
                        <Select
                          value={filters.ownerId || "all"}
                          onValueChange={(next) =>
                            next && setParam("ownerId", next === "all" ? undefined : next)
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {(value) =>
                                value === "all"
                                  ? t("All")
                                  : (users.find((u) => u.id === value)?.name ?? t("All"))
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">{t("All")}</SelectItem>
                            {users.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium">{t("Processes")}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {PROCESS_KEYS.map((key) => {
                          const active = (filters.processes ?? []).includes(key);
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                const next = active
                                  ? (filters.processes ?? []).filter((value) => value !== key)
                                  : [...(filters.processes ?? []), key];
                                setParam("processes", next.length ? next.join(",") : undefined);
                              }}
                              className={cn(
                                "cursor-pointer rounded-full px-2 py-0.5 text-xs transition-colors",
                                active
                                  ? "bg-blue-500/10 text-blue-500"
                                  : "bg-muted text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {t(PROCESS_LABELS[key])}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </PmsPopover>
                <PmsIconButton
                  icon={Search}
                  label={t("Search")}
                  active={searchOpen}
                  onClick={() => setSearchOpen((value) => !value)}
                />
                <PmsIconButton
                  icon={CheckSquare}
                  label={t("Select items")}
                  active={selectionMode}
                  onClick={() => {
                    setSelectionMode((value) => !value);
                    setSelected([]);
                  }}
                />
                <PmsPopover icon={SlidersHorizontal} label={t("View options")}>
                  <div className="space-y-4">
                    <PmsOptionGroup
                      title="GROUP BY"
                      options={GROUP_BY}
                      value={groupBy}
                      onPick={(value) => setParam("groupBy", value === "Status" ? undefined : value)}
                    />
                    <PmsOptionGroup
                      title="SORT BY"
                      options={SORT_BY}
                      value={sortBy}
                      onPick={(value) =>
                        setParam("sortBy", value === "Recently updated" ? undefined : value)
                      }
                    />
                  </div>
                </PmsPopover>
              </div>
              {searchOpen ? (
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setParam("q", event.target.value)}
                  placeholder={t("Search products...")}
                  className="h-8 w-44 rounded-lg border border-border bg-background px-2 text-xs outline-none"
                />
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={importRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(event) => void importCsv(event.target.files?.[0])}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => importRef.current?.click()}
              >
                <Upload />
                {t("Import CSV")}
              </Button>
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download />
                {t("Export CSV")}
              </Button>
              <PmsNewButton label={t("New product")} onClick={() => setCreating(true)} />
            </div>
          </>
        }
      >
        {selectionMode && selected.length ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
            <span className="text-xs font-medium">
              {t("N selected", { n: selected.length })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void run(async () => {
                    for (const id of selected) await setProductActiveStatus(id, "disabled");
                    setSelected([]);
                    setSelectionMode(false);
                  })
                }
              >
                <Ban />
                {t("Disable")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSelected([]);
                  setSelectionMode(false);
                }}
              >
                <X />
                {t("Cancel")}
              </Button>
            </div>
          </div>
        ) : null}

        {view === "List" ? (
          <>
            <PmsHeader columns={columns} columnsMenu={columnsMenu} titleW={TITLE_W} />
            {groups.map((group) => (
              <PmsGroup
                key={group.label}
                label={group.label}
                count={group.items.length}
                collapsed={collapsed.includes(group.label)}
                onToggle={() =>
                  setCollapsed((prev) =>
                    prev.includes(group.label)
                      ? prev.filter((item) => item !== group.label)
                      : [...prev, group.label],
                  )
                }
              >
                {group.items.map((row) => (
                  <PmsRow
                    key={row.id}
                    icon={
                      selectionMode ? (
                        <input
                          type="checkbox"
                          aria-label={t("Select items")}
                          checked={selected.includes(row.id)}
                          onChange={() => toggleSelected(row.id)}
                          className="cursor-pointer"
                        />
                      ) : imageOf(row) ? (
                        <img
                          src={imageOf(row) || undefined}
                          alt={row.name ?? t("Product image")}
                          className="size-8 rounded object-cover"
                        />
                      ) : (
                        <Package className="size-4 text-blue-500" />
                      )
                    }
                    title={row.name || t("Name pending")}
                    titleW={TITLE_W}
                    description={`${row.productNo ?? "—"} · ${row.description ?? ""}`}
                    href={`/apps/products/${row.id}`}
                    actions={rowActions(row)}
                    cells={
                      <Fragment>
                        {visible("Product no.") ? (
                          <PmsCell w="w-32">
                            <span className="text-xs font-medium text-blue-500">
                              {row.productNo ?? "—"}
                            </span>
                          </PmsCell>
                        ) : null}
                        {visible("Category") ? (
                          <PmsCell w="w-32">{categoryName(row.categoryId)}</PmsCell>
                        ) : null}
                        {visible("Custom mode") ? (
                          <PmsCell w="w-32">{label(CUSTOM_MODE_LABELS, row.customMode)}</PmsCell>
                        ) : null}
                        {visible("Processes") ? (
                          <PmsCell w="w-40">
                            <div className="flex flex-wrap gap-1">
                              {asStringArray(row.processes).length ? (
                                asStringArray(row.processes).map((key) => (
                                  <span
                                    key={key}
                                    className="rounded-full bg-muted px-2 py-0.5 text-xs"
                                  >
                                    {label(PROCESS_LABELS, key)}
                                  </span>
                                ))
                              ) : (
                                <span>—</span>
                              )}
                            </div>
                          </PmsCell>
                        ) : null}
                        {visible("Audience") ? (
                          <PmsCell w="w-28">{label(AUDIENCE_LABELS, row.audience)}</PmsCell>
                        ) : null}
                        {visible("Linked projects") ? (
                          <PmsCell w="w-28">{row.projectCount ?? 0}</PmsCell>
                        ) : null}
                        {visible("Status") ? (
                          <PmsCell w="w-28">
                            <span
                              className={cn(
                                "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                                ACTIVE_STATUS_TONE[row.activeStatus] ??
                                  "bg-muted text-muted-foreground",
                              )}
                            >
                              {label(ACTIVE_STATUS_LABELS, row.activeStatus)}
                            </span>
                          </PmsCell>
                        ) : null}
                        {visible("Updated") ? (
                          <PmsCell w="w-32">{formatDate(row.updatedAt)}</PmsCell>
                        ) : null}
                      </Fragment>
                    }
                  />
                ))}
              </PmsGroup>
            ))}
            {!list.length ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {t("No products yet")}
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex w-max min-w-full items-start gap-4 p-4">
            {boardColumns.map(({ key, tone, items }) => (
              <div
                key={key}
                className={`flex w-72 shrink-0 flex-col items-start gap-2 rounded-2xl border border-border p-2 ${tone.wrap}`}
              >
                <div className="flex w-full items-center gap-2 px-2 py-1.5">
                  <span className={`size-2 shrink-0 rounded-full ${tone.dot}`} />
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">
                    {label(ACTIVE_STATUS_LABELS, key)}
                  </p>
                  <span
                    className={`inline-flex h-5 items-center rounded-4xl border bg-background px-2 text-[11px] font-medium ${tone.badge}`}
                  >
                    {String(items.length).padStart(2, "0")}
                  </span>
                </div>
                <div className="flex w-full flex-col items-start gap-2">
                  {items.map((row) => (
                    <div
                      key={row.id}
                      className="relative flex w-full flex-col gap-3 rounded-xl bg-card p-3 shadow-sm"
                    >
                      <div className="flex items-center gap-2">
                        {imageOf(row) ? (
                          <img
                            src={imageOf(row) || undefined}
                            alt={row.name ?? t("Product image")}
                            className="size-8 shrink-0 rounded object-cover"
                          />
                        ) : (
                          <Package className="size-4 shrink-0 text-blue-500" />
                        )}
                        <Link
                          to={`/apps/products/${row.id}`}
                          className="min-w-0 flex-1 cursor-pointer truncate text-sm font-medium hover:underline"
                        >
                          {row.name || t("Name pending")}
                        </Link>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="truncate">{row.productNo ?? "—"}</span>
                        <span className="shrink-0">
                          {t("N projects", { n: row.projectCount ?? 0 })}
                        </span>
                      </div>
                      {row.namePending ? (
                        <span
                          className={`w-fit rounded-full px-2 py-0.5 text-xs font-medium ${PENDING_TONE}`}
                        >
                          {t("Name pending")}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </PmsCard>

      <ProductFormDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(id) => navigate(`/apps/products/${id}`)}
        onChanged={async () => {
          await mutate();
        }}
      />
    </PmsPage>
  );
}
