import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * 事项详情里的「属性表」外壳与行：卡片 + 标题头 + divide-y 标签/值行。
 * 事项详情页与设置页「默认事项」弹窗共用；样式一致，内容逻辑各自实现。
 * `collapsible` 为 true 时标题头带收起/展开按钮。
 */
export function PropertiesPanel({
  title,
  action,
  collapsible = false,
  children,
}: {
  title: string;
  action?: ReactNode;
  collapsible?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <section className="h-fit rounded-xl border border-border bg-card">
      <div
        className={cn(
          "flex items-center justify-between gap-3 px-5 py-4",
          !collapsed && "border-b border-border",
        )}
      >
        <h2 className="text-base font-semibold">{title}</h2>
        <div className="flex items-center gap-2">
          {action}
          {collapsible ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={collapsed ? t("Expand") : t("Collapse")}
              title={collapsed ? t("Expand") : t("Collapse")}
              onClick={() => setCollapsed((prev) => !prev)}
            >
              <ChevronDown className={cn("size-4 transition-transform", collapsed && "-rotate-90")} />
            </Button>
          ) : null}
        </div>
      </div>
      {collapsed ? null : <div className="divide-y divide-border px-5">{children}</div>}
    </section>
  );
}

export function PropertyRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 text-sm">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="flex min-w-0 flex-1 justify-end text-end">{children}</span>
    </div>
  );
}
