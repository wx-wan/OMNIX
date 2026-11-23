"use client";

import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";

import type { Customer } from "@/api/customers/use-customers";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { customerImage } from "./customer-adapter";
import { CompanyAvatar, PAGE_SIZE } from "./customer-shared";

export function CustomerList({
  rows,
  activeId,
  onSelect,
  query,
  onQueryChange,
  page,
  onPageChange,
  total,
  isLoading,
  ownerName,
}: {
  rows: Customer[];
  activeId: string | null;
  onSelect: (id: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  total: number;
  isLoading: boolean;
  ownerName: (id?: string | null) => string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex h-[900px] flex-col border-e">
      <div className="p-4">
        <SearchField placeholder={t("Search Contacts...")} value={query} onChange={(event) => onQueryChange(event.target.value)} />
      </div>
      <div className="relative min-h-0 flex-1">
        <div className="h-full overflow-y-auto">
          {isLoading ? <Loading className="min-h-24" /> : null}
          {!isLoading && !rows.length ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t("No contacts")}</p> : null}
          {rows.map((row) => (
            <button key={row.id} onClick={() => onSelect(row.id)}
              className={`flex w-full items-center gap-3 border-b px-4 py-3 text-start ${activeId === row.id ? "bg-muted/70" : "hover:bg-muted/40"}`}>
              <CompanyAvatar name={row.name} src={customerImage(row)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{row.name}</p>
                <p className="truncate text-xs text-muted-foreground">{row.customerNo} · {ownerName(row.ownerId)}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t px-4 py-2">
        <Button variant="ghost" size="icon" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="text-xs text-muted-foreground">{page} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
        <Button variant="ghost" size="icon" disabled={rows.length < PAGE_SIZE} onClick={() => onPageChange(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
