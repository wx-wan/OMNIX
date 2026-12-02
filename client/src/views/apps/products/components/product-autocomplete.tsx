"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteStatus,
} from "@/components/ui/autocomplete";
import type { ProductMasterRecord } from "@/api/products/product-master";

const SPRING = { type: "spring", bounce: 0.15, duration: 0.3 } as const;

/**
 * 产品库模糊搜索输入：按产品名称 / 描述模糊匹配，也兼容编号与型号。
 * 输入自由文本表示新建需求；选中产品回传 productId 与产品对象，由调用方决定回填字段。
 */
export function ProductAutocomplete({
  value,
  inputValue = "",
  onChange,
  onInputValueChange,
  onPick,
  products = [],
  placeholder,
}: {
  value?: string;
  inputValue?: string;
  onChange?: (productId?: string) => void;
  onInputValueChange?: (name: string) => void;
  onPick?: (product: ProductMasterRecord) => void;
  products?: ProductMasterRecord[];
  placeholder?: string;
}) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<number | null>(null);
  const hasAnimatedRef = useRef(false);
  const selected = products.find((product) => product.id === value);
  const labelOf = (product: ProductMasterRecord) => product.name || t("Name pending");
  const selectedLabel = selected ? labelOf(selected) : "";

  const cancelBlur = () => {
    if (blurTimer.current !== null) window.clearTimeout(blurTimer.current);
    blurTimer.current = null;
  };

  const keyword = inputValue.trim().toLowerCase();
  const matches = products
    .filter((product) => {
      if (!keyword) return false;
      return (
        labelOf(product).toLowerCase().includes(keyword) ||
        (product.description ?? "").toLowerCase().includes(keyword) ||
        (product.productNo ?? "").toLowerCase().includes(keyword) ||
        (product.modelNo ?? "").toLowerCase().includes(keyword)
      );
    })
    .slice(0, 20);

  useEffect(() => {
    if (matches.length) hasAnimatedRef.current = true;
  }, [matches.length]);

  return (
    <Autocomplete
      value={value ?? null}
      inputValue={inputValue}
      open={focused && matches.length > 0}
      onOpenChange={setFocused}
      onInputValueChange={(next) => {
        onInputValueChange?.(next);
        if (next !== selectedLabel) onChange?.(undefined);
      }}
      onValueChange={(id) => {
        cancelBlur();
        onChange?.(id ?? undefined);
        const picked = matches.find((product) => product.id === id);
        if (picked) onPick?.(picked);
      }}
    >
      <div onMouseDownCapture={cancelBlur}>
        <AutocompleteInput
          className="min-w-0"
          placeholder={placeholder ?? t("Search products...")}
          showTrigger
          showClear
          onFocus={() => {
            cancelBlur();
            setFocused(true);
          }}
          onClick={() => {
            cancelBlur();
            setFocused(true);
          }}
          onBlur={() => {
            cancelBlur();
            blurTimer.current = window.setTimeout(() => setFocused(false), 120);
          }}
        />
      </div>
      <AutocompleteContent>
        <AutocompleteStatus>
          {t("N products", { n: matches.length })}
        </AutocompleteStatus>
        <AutocompleteList>
          {matches.map((product, idx) => (
            <AutocompleteItem
              key={product.id}
              value={product.id}
              label={labelOf(product)}
              className="rounded-lg py-1.5"
            >
              <motion.div
                initial={hasAnimatedRef.current ? false : { opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={hasAnimatedRef.current ? undefined : { ...SPRING, delay: idx * 0.04 }}
                className="flex w-full items-center gap-2.5"
              >
                <Avatar className="size-9 shrink-0">
                  <AvatarImage
                    src={product.primaryImage?.url ?? product.image ?? undefined}
                    alt={labelOf(product)}
                  />
                  <AvatarFallback>{labelOf(product).slice(0, 2)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{labelOf(product)}</p>
                  <p className="text-muted-foreground truncate text-xs">
                    {product.description || "—"}
                  </p>
                </div>
              </motion.div>
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}

export default ProductAutocomplete;
