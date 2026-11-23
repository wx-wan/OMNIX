"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@/components/ui/autocomplete";

const OPTIONS = ["普通职员", "中层管理者", "高层管理者"] as const;

/** 职级选择：系统 Autocomplete，聚焦展开全部、输入过滤；存储值为中文职级名。 */
export function JobRankSelect({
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

  const selected = OPTIONS.find((option) => option === value || t(option) === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return OPTIONS;
    return OPTIONS.filter((option) => [option, t(option)].some((field) => field.toLowerCase().includes(q)));
  }, [query, t]);

  return (
    <Autocomplete
      key={value}
      open={open}
      onOpenChange={setOpen}
      defaultInputValue={selected ? t(selected) : ""}
      onInputValueChange={setQuery}
      onValueChange={(next) => {
        setQuery("");
        if (!next) {
          onChange("");
          return;
        }
        onChange(OPTIONS.find((option) => option === next || t(option) === next) ?? next);
      }}
    >
      <AutocompleteInput
        id={id}
        placeholder={placeholder ?? t("Please select")}
        showClear
        onFocus={() => setOpen(true)}
      />
      <AutocompleteContent>
        <AutocompleteList>
          {filtered.map((option) => (
            <AutocompleteItem key={option} value={option} label={t(option)} className="py-2">
              <span className="truncate text-sm">{t(option)}</span>
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}

export default JobRankSelect;
