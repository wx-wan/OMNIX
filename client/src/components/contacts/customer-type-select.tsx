"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BadgeCheck,
  Building2,
  Globe2,
  GraduationCap,
  Handshake,
  Landmark,
  Store,
  type LucideIcon,
} from "lucide-react";

import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteStatus,
} from "@/components/ui/autocomplete";

type TypeOption = {
  value: string;
  labelKey: string;
  detailKey: string;
  icon: LucideIcon;
};

const OPTIONS: TypeOption[] = [
  { value: "跨境电商类型", labelKey: "跨境电商类型", detailKey: "跨境电商平台与海外客户", icon: Globe2 },
  { value: "传统商超类型", labelKey: "传统商超类型", detailKey: "商超零售与线下渠道", icon: Store },
  { value: "品牌 & 代工类型", labelKey: "品牌 & 代工类型", detailKey: "自有品牌与 OEM 代工", icon: BadgeCheck },
  { value: "教育文旅类型", labelKey: "教育文旅类型", detailKey: "教育、文旅与礼品采购", icon: GraduationCap },
  { value: "渠道分销 & 代理类", labelKey: "渠道分销 & 代理类", detailKey: "经销商、代理商与分销渠道", icon: Handshake },
  { value: "政企 & 单位采购类", labelKey: "政企 & 单位采购类", detailKey: "政企单位与批量采购", icon: Landmark },
  { value: "传统贸易类型", labelKey: "传统贸易类型", detailKey: "传统进出口贸易客户", icon: Building2 },
];

function TypeBadge({ option, className = "size-9" }: { option: TypeOption; className?: string }) {
  const Icon = option.icon;
  return (
    <span className={`flex ${className} shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground`}>
      <Icon className="size-4" />
    </span>
  );
}

/** 客户类型图标：与客户来源图标对称，供列表/详情只读展示复用。 */
export function CustomerTypeIcon({ value, className = "size-5" }: {
  value?: string | null;
  className?: string;
}) {
  const { t } = useTranslation();
  const option = OPTIONS.find((item) => item.value === value || t(item.labelKey) === value);
  return option ? <TypeBadge option={option} className={className} /> : null;
}

/** 客户类型：系统 Autocomplete + 圆形类型图标 + 两行说明；存储值为中文类型名。 */
export function CustomerTypeSelect({
  value,
  onChange,
  placeholder,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const selected = OPTIONS.find((option) => option.value === value || t(option.labelKey) === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return OPTIONS;
    return OPTIONS.filter((option) =>
      [option.value, t(option.labelKey), t(option.detailKey)].some((field) => field.toLowerCase().includes(q)),
    );
  }, [query, t]);

  return (
    <Autocomplete
      key={value}
      open={open}
      onOpenChange={setOpen}
      defaultInputValue={selected ? t(selected.labelKey) : value}
      onInputValueChange={setQuery}
      onValueChange={(next) => {
        setQuery("");
        if (!next) {
          onChange("");
          return;
        }
        onChange(OPTIONS.find((option) => option.value === next || t(option.labelKey) === next)?.value ?? next);
      }}
    >
      <div className="relative">
        <AutocompleteInput
          id={id}
          placeholder={placeholder ?? t("Select")}
          showTrigger
          showClear
          onFocus={() => setOpen(true)}
          className={selected ? "ps-10!" : undefined}
        />
        {selected ? (
          <span className="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2">
            <TypeBadge option={selected} className="size-5" />
          </span>
        ) : null}
      </div>
      <AutocompleteContent>
        <AutocompleteStatus>
          {filtered.length === 1
            ? t("{{count}} type found", { count: filtered.length })
            : t("{{count}} types found", { count: filtered.length })}
        </AutocompleteStatus>
        <AutocompleteList>
          {filtered.map((option) => (
            <AutocompleteItem key={option.value} value={option.value} label={t(option.labelKey)} className="py-1.5">
              <span className="flex w-full items-center gap-2.5">
                <TypeBadge option={option} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{t(option.labelKey)}</span>
                  <span className="truncate text-xs text-muted-foreground">{t(option.detailKey)}</span>
                </span>
              </span>
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}

export default CustomerTypeSelect;
