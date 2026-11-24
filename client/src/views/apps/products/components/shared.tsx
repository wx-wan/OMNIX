import type { ReactNode } from "react";

/** 与项目详情 / 客户详情右栏逐字一致的标准详情行；产品模块内唯一实现。 */
export const detailRow = (label: string, value: ReactNode) => (
  <div className="flex items-center justify-between gap-3 px-5 py-3">
    <span className="text-sm text-muted-foreground">{label}</span>
    <div className="min-w-0 text-sm font-medium">{value}</div>
  </div>
);

/** 内容区分段内的字段行，沿用项目详情 Overview 列表的间距。 */
export const fieldRow = (label: string, value: ReactNode) => (
  <div className="flex items-center justify-between gap-3 py-3">
    <span className="text-sm text-muted-foreground">{label}</span>
    <span className="min-w-0 truncate text-sm font-medium">{value}</span>
  </div>
);

export function Section({
  title,
  action,
  children,
  last = false,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <div className={last ? "p-5" : "border-b border-border p-5"}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium">{title}</h3>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <p className="p-5 text-sm text-muted-foreground">{message}</p>;
}

export const formatDate = (value?: string | null) => value?.slice(0, 10) ?? "—";

export const asStringArray = (value?: string[] | null): string[] =>
  Array.isArray(value) ? value : [];

export const displayValue = (value?: string | number | null) =>
  value == null || value === "" ? "—" : String(value);

/** 规格 payload 摊平成 dot path，供版本展示与 diff 使用。 */
export const flattenPayload = (
  value: unknown,
  prefix = "",
  out: Record<string, unknown> = {},
): Record<string, unknown> => {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length && prefix) out[prefix] = {};
    entries.forEach(([key, child]) =>
      flattenPayload(child, prefix ? `${prefix}.${key}` : key, out),
    );
  } else {
    out[prefix || "$"] = Array.isArray(value) ? JSON.stringify(value) : value;
  }
  return out;
};
