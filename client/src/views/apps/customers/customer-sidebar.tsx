"use client";

import { useTranslation } from "react-i18next";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { NAV, type CustomerView } from "./customer-shared";

export function CustomerSidebar({
  view,
  onViewChange,
  onCreate,
}: {
  view: CustomerView;
  onViewChange: (view: CustomerView) => void;
  onCreate: () => void;
}) {
  const { t } = useTranslation();
  return (
    <aside className="border-e p-4">
      <Button variant="outline" size="sm" className="w-full" onClick={onCreate}>
        <Plus className="me-1 h-4 w-4" />{t("New customer")}
      </Button>
      <nav className="mt-4 flex flex-col gap-1">
        <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground">{t("Customer management")}</p>
        {NAV.map(({ value, label, icon: Icon }) => (
          <button key={value} onClick={() => onViewChange(value)}
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm ${view === value ? "bg-foreground text-background" : "hover:bg-muted"}`}>
            <Icon className="h-4 w-4" />{t(label)}
          </button>
        ))}
      </nav>
    </aside>
  );
}
