"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { countries } from "country-data-list";

import { COMMON_COUNTRY_CODES, CountryFlag } from "@/components/shared/CountryFlag";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteStatus,
} from "@/components/ui/autocomplete";

type CountryRow = { code: string; zh: string; en: string };

const ZH: Record<string, string> = {
  CN: "中国", HK: "中国香港", TW: "中国台湾", US: "美国", CA: "加拿大", MX: "墨西哥", BR: "巴西",
  DE: "德国", GB: "英国", FR: "法国", IT: "意大利", ES: "西班牙", NL: "荷兰", PL: "波兰", RU: "俄罗斯",
  TR: "土耳其", JP: "日本", KR: "韩国", IN: "印度", VN: "越南", TH: "泰国", MY: "马来西亚",
  ID: "印度尼西亚", SG: "新加坡", PH: "菲律宾", AE: "阿联酋", SA: "沙特阿拉伯", AU: "澳大利亚",
  ZA: "南非", EG: "埃及",
};

const zhNames = new Intl.DisplayNames(["zh-CN"], { type: "region" });

/** 全量 ISO 国家/地区；中文名走 Intl.DisplayNames，常用地区保留项目既有译法。 */
const COMMON_RANK = new Map(COMMON_COUNTRY_CODES.map((code, index) => [code.toUpperCase(), index]));

const ALL: CountryRow[] = (countries.all as Array<{ alpha2: string; name: string; emoji?: string; status?: string; ioc?: string }>)
  .filter((country) =>
    Boolean(country.emoji) && country.status !== "deleted" && country.ioc !== "PRK" && country.alpha2?.length === 2,
  )
  .map((country) => ({
    code: country.alpha2,
    zh: ZH[country.alpha2] ?? zhNames.of(country.alpha2) ?? country.name,
    en: country.name,
  }))
  .sort((a, b) => (COMMON_RANK.get(a.code) ?? Number.MAX_SAFE_INTEGER) - (COMMON_RANK.get(b.code) ?? Number.MAX_SAFE_INTEGER));

export const COUNTRIES = ALL.map((country) => country.zh) as [string, ...string[]];

const enNames = new Intl.DisplayNames(["en"], { type: "region" });

/** 将已保存的中文/英文国家名解析为 alpha2，用于详情中的圆形国旗。 */
export function countryCodeFromName(name?: string | null): string | undefined {
  const value = name?.trim();
  if (!value) return undefined;
  const upper = value.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper)) return upper;
  const lower = value.toLowerCase();
  return ALL.find((country) =>
    country.zh === value ||
    country.code === upper ||
    country.en.toLowerCase() === lower ||
    enNames.of(country.code)?.toLowerCase() === lower,
  )?.code;
}

/** 国家/地区选择：系统 Autocomplete + 圆形国旗 + 双语文本；value 仍存中文名。 */
export function CountrySelect({
  value,
  onChange,
  placeholder,
  id,
  mode = "select",
}: {
  value: string;
  onChange: (country: string) => void;
  placeholder?: string;
  id?: string;
  /** select=点击/聚焦即展开完整列表且仍可输入过滤；input=仅输入时展开。 */
  mode?: "select" | "input";
}) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const zh = i18n.resolvedLanguage === "ch" || i18n.language?.startsWith("zh");

  const selected = ALL.find((country) => country.zh === value || country.en === value || country.code === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL;
    return ALL.filter((country) =>
      [country.zh, country.en, country.code].some((field) => field.toLowerCase().includes(q)),
    );
  }, [query]);

  return (
    <Autocomplete
      open={mode === "select" ? open : undefined}
      onOpenChange={mode === "select" ? setOpen : undefined}
      defaultInputValue={selected ? (zh ? selected.zh : selected.en) : ""}
      onInputValueChange={(next) => {
        setQuery(next);
        if (mode === "input" && next) setOpen(true);
      }}
      onValueChange={(code) => {
        setQuery("");
        if (!code) {
          onChange("");
          return;
        }
        const picked = ALL.find((country) => country.code === code);
        if (picked) onChange(picked.zh);
      }}
    >
      <div className="relative">
        <AutocompleteInput
          id={id}
          placeholder={placeholder ?? t("Search country...")}
          showClear
          showTrigger
          onFocus={mode === "select" ? () => setOpen(true) : undefined}
          className={selected ? "ps-10!" : undefined}
        />
        {selected ? (
          <span className="pointer-events-none absolute start-3 top-1/2 z-10 flex size-5 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-muted">
            <CountryFlag countryCode={selected.code} />
          </span>
        ) : null}
      </div>
      <AutocompleteContent>
        <AutocompleteStatus>
          {filtered.length === 1 ? t("{{count}} country found", { count: filtered.length }) : t("{{count}} countries found", { count: filtered.length })}
        </AutocompleteStatus>
        <AutocompleteList>
          {filtered.map((country) => (
            <AutocompleteItem key={country.code} value={country.code} label={zh ? country.zh : country.en} className="py-1.5">
              <span className="flex w-full items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
                  <CountryFlag countryCode={country.code} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{zh ? country.zh : country.en}</span>
                  <span className="truncate text-xs text-muted-foreground">{country.code}</span>
                </span>
              </span>
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}
