"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Icon as IconifyIcon } from "@iconify/react";
import {
  Globe,
  Handshake,
  MapPin,
  Share2,
  Store,
  Tent,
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

type SourceOption = {
  value: string;
  labelKey: string;
  detailKey: string;
  icon?: LucideIcon;
  badge?: string;
  brand?: string;
  search?: string[];
};

const OPTIONS: SourceOption[] = [
  { value: "景元店", labelKey: "景元店", detailKey: "品类供应链", icon: Store, badge: "1688", search: ["1688"] },
  { value: "寿春店", labelKey: "寿春店", detailKey: "玩具定制", brand: "simple-icons:alibabadotcom", search: ["国际站", "Alibaba"] },
  { value: "微它店", labelKey: "微它店", detailKey: "宠物品牌组合", brand: "simple-icons:alibabadotcom", search: ["Alibaba"] },
  { value: "社媒", labelKey: "社媒", detailKey: "社媒平台开发", icon: Share2 },
  { value: "独立站", labelKey: "独立站", detailKey: "官网表单与询盘", icon: Globe },
  { value: "展会", labelKey: "展会", detailKey: "线下展会获取", icon: Tent },
  { value: "转介绍", labelKey: "转介绍", detailKey: "客户或伙伴推荐", icon: Handshake },
  { value: "拜访", labelKey: "拜访", detailKey: "上门拜访建立联系", icon: MapPin },
];

/** 来源值可为选项名，也可为渠道别名（如 1688 / Alibaba），只读展示需兼容。 */
export function sourceOptionFor(value?: string | null) {
  if (!value) return undefined;
  return OPTIONS.find((option) =>
    option.value === value ||
    option.badge === value ||
    (option.search ?? []).some((alias) => alias.toLowerCase() === value.toLowerCase()),
  );
}

export function CustomerSourceIcon({
  value,
  className = "size-5",
}: {
  value?: string | null;
  className?: string;
}) {
  const option = sourceOptionFor(value);
  return option ? <SourceBadge option={option} className={className} /> : null;
}

function SourceBadge({ option, className = "size-9" }: { option: SourceOption; className?: string }) {
  const Icon = option.icon;
  return (
    <span className={`flex ${className} shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground`}>
      {option.badge ? (
        <span className="text-[10px] font-semibold leading-none">{option.badge}</span>
      ) : option.brand ? (
        <IconifyIcon icon={option.brand} className="size-4" />
      ) : Icon ? (
        <Icon className="size-4" />
      ) : null}
    </span>
  );
}

/** 客户来源：系统 Autocomplete + 圆形渠道图标 + 两行渠道信息；存储值仍是中文来源名。 */
export function CustomerSourceSelect({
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
  const display = (option: SourceOption) => t(option.labelKey);
  const detail = (option: SourceOption) => (option.detailKey ? t(option.detailKey) : "");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return OPTIONS;
    return OPTIONS.filter((option) =>
      [option.value, t(option.labelKey), detail(option), ...(option.search ?? [])]
        .some((field) => field.toLowerCase().includes(q)),
    );
  }, [query, t]);

  return (
    <Autocomplete
      key={value}
      open={open}
      onOpenChange={setOpen}
      defaultInputValue={selected ? display(selected) : value}
      onInputValueChange={setQuery}
      onValueChange={(next) => {
        setQuery("");
        if (!next) {
          onChange("");
          return;
        }
        onChange(next);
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
            <SourceBadge option={selected} className="size-5" />
          </span>
        ) : null}
      </div>
      <AutocompleteContent>
        <AutocompleteStatus>
          {filtered.length === 1
            ? t("{{count}} source found", { count: filtered.length })
            : t("{{count}} sources found", { count: filtered.length })}
        </AutocompleteStatus>
        <AutocompleteList>
          {filtered.map((option) => (
            <AutocompleteItem
              key={option.value}
              value={option.value}
              label={display(option)}
              className="py-1.5"
            >
              <span className="flex w-full items-center gap-2.5">
                <SourceBadge option={option} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{display(option)}</span>
                  {detail(option) ? (
                    <span className="truncate text-xs text-muted-foreground">{detail(option)}</span>
                  ) : null}
                </span>
              </span>
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}

export default CustomerSourceSelect;
