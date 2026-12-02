"use client";

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

const tags = [
  { id: "remote", label: "Remote", count: 42 },
  { id: "full-time", label: "Full time", count: 87 },
  { id: "contract", label: "Contract", count: 19 },
  { id: "senior", label: "Senior", count: 34 },
  { id: "design", label: "Design", count: 23 },
  { id: "engineering", label: "Engineering", count: 61 },
  { id: "visa", label: "Visa sponsor", count: 8 },
];

export type CheckboxFilterItem = {
  id: string;
  label: string;
  /** 第二语言标签，在同一胶囊内以浅色小字并列显示。 */
  secondary?: string;
  count?: number;
};

export type CheckboxFilterProps = {
  items?: CheckboxFilterItem[];
  value?: string[];
  onChange?: (value: string[]) => void;
  label?: string;
  className?: string;
  /** 选中/空态提示；不传则保留原 block 的 jobs 文案。 */
  hintLabel?: (count: number) => string;
  emptyLabel?: string;
};

const CheckboxDemo = ({
  items = tags,
  value,
  onChange,
  label = "Filter jobs",
  className,
  hintLabel,
  emptyLabel,
}: CheckboxFilterProps) => {
  const { t } = useTranslation();
  const [internal, setInternal] = useState<string[]>(["remote", "engineering"]);
  const labelId = useId();
  const selected = value ?? internal;

  const update = (next: string[]) => {
    if (value === undefined) setInternal(next);
    onChange?.(next);
  };

  const toggle = (id: string, checked: boolean) =>
    update(checked ? [...selected, id] : selected.filter((item) => item !== id));

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className={cn("flex w-full max-w-md flex-col gap-3", className)}
    >
      <div className="flex items-center justify-between">
        <p id={labelId} className="text-sm font-medium text-foreground">{label}</p>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => update([])}
            className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            {t("Clear all")}
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((tag) => (
          <label
            key={tag.id}
            className="flex cursor-pointer items-center gap-2 rounded-full border border-border py-1.5 pr-3 pl-2 text-sm text-muted-foreground transition-colors select-none hover:bg-muted hover:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-data-checked:border-foreground/40 has-data-checked:bg-muted has-data-checked:text-foreground"
          >
            <Checkbox
              checked={selected.includes(tag.id)}
              onCheckedChange={(checked) => toggle(tag.id, Boolean(checked))}
              className="rounded-full"
            />
            <span>{tag.label}</span>
            {tag.secondary ? (
              <span className="text-xs text-muted-foreground/70">{tag.secondary}</span>
            ) : null}
            {tag.count !== undefined ? (
              <span className="text-xs text-muted-foreground tabular-nums">{tag.count}</span>
            ) : null}
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {selected.length
          ? hintLabel
            ? hintLabel(selected.length)
            : t("N filters applied", { n: selected.length })
          : emptyLabel ?? t("Showing all jobs")}
      </p>
    </div>
  );
};

export default CheckboxDemo;
