import * as React from "react";
import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

export type NumberFormatMode = "decimal" | "percent";

export type NumberFormatOptions = {
  precision?: number;
  thousands?: boolean;
  mode?: NumberFormatMode;
  trimTrailingZeros?: boolean;
};

type InputNumberProps = Omit<
  React.ComponentProps<"input">,
  | "type"
  | "value"
  | "defaultValue"
  | "onChange"
  | "onFocus"
  | "onBlur"
  | "onKeyDown"
  | "inputMode"
  | "autoComplete"
> & {
  value?: number | string;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  showStepper?: boolean;
  precision?: number;
  thousands?: boolean;
  mode?: NumberFormatMode;
  trimTrailingZeros?: boolean;
};

const roundTo = (value: number, precision: number) =>
  Number.isFinite(value) ? Number(value.toFixed(precision)) : 0;

const clampValue = (value: number, min?: number, max?: number) => {
  let result = value;
  if (min !== undefined && result < min) result = min;
  if (max !== undefined && result > max) result = max;
  return result;
};

/** 输入过程中的原文只有解析成功才同步给上层；中间态（空、单独的小数点、负号）保留在草稿里。 */
const parseRaw = (raw: string, mode: NumberFormatMode): number | null => {
  const cleaned = raw.replace(/,/g, "").replace(/[^0-9.-]/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "." || cleaned === "-.") return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return null;
  return mode === "percent" ? parsed / 100 : parsed;
};

/** 统一数字展示：金额固定小数位 + 千分位；百分比按 0.25 → 25% 展示；可按需去尾零。 */
export function formatInputNumber(value: number, options: NumberFormatOptions = {}) {
  const {
    precision = 2,
    thousands = false,
    mode = "decimal",
    trimTrailingZeros = false,
  } = options;
  const numeric = Number.isFinite(value) ? value : 0;
  const scaled = mode === "percent" ? numeric * 100 : numeric;
  const rounded = roundTo(scaled, precision);

  if (thousands) {
    return new Intl.NumberFormat("zh-CN", {
      minimumFractionDigits: trimTrailingZeros ? 0 : precision,
      maximumFractionDigits: precision,
    }).format(rounded);
  }
  if (trimTrailingZeros) return String(rounded);
  return rounded.toFixed(precision);
}

/** 全站金额口径：¥ + 两位小数 + 千分位。 */
export function formatCurrency(value: number, options: NumberFormatOptions = {}) {
  return `¥${formatInputNumber(value, { precision: 2, thousands: true, ...options })}`;
}

function InputNumber({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  suffix,
  showStepper = true,
  className,
  disabled,
  precision = 2,
  thousands = false,
  mode = "decimal",
  trimTrailingZeros = false,
  ...props
}: InputNumberProps) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const [focused, setFocused] = React.useState(false);

  const numeric = Number(value);
  const current = Number.isFinite(numeric) ? numeric : 0;
  const options: NumberFormatOptions = { precision, thousands, mode, trimTrailingZeros };
  const display = focused && draft !== null ? draft : formatInputNumber(current, options);
  const resolvedSuffix = mode === "percent" ? "%" : suffix;

  const commitDraft = () => {
    const parsed = parseRaw(draft ?? display, mode);
    const next = parsed === null ? current : clampValue(parsed, min, max);
    setFocused(false);
    setDraft(null);
    onValueChange?.(next);
  };

  const stepBy = (direction: -1 | 1) =>
    onValueChange?.(clampValue(roundTo(current + direction * step, precision), min, max));

  return (
    <InputGroup className={cn("h-8", className)}>
      {showStepper ? (
        <InputGroupAddon align="inline-start">
          <InputGroupButton
            size="icon-xs"
            aria-label="Decrease"
            disabled={disabled || (min !== undefined && current <= min)}
            onClick={() => stepBy(-1)}
          >
            <Minus />
          </InputGroupButton>
        </InputGroupAddon>
      ) : null}
      <InputGroupInput
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className="text-center tabular-nums"
        value={display}
        disabled={disabled}
        {...props}
        onFocus={() => {
          setDraft(formatInputNumber(current, options));
          setFocused(true);
        }}
        onBlur={commitDraft}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        onChange={(event) => {
          const raw = event.target.value.replace(/[^0-9.,-]/g, "");
          setDraft(raw);
          const parsed = parseRaw(raw, mode);
          if (parsed !== null) onValueChange?.(clampValue(parsed, min, max));
        }}
      />
      {resolvedSuffix ? (
        <InputGroupAddon align="inline-end" className="px-1">
          {resolvedSuffix}
        </InputGroupAddon>
      ) : null}
      {showStepper ? (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label="Increase"
            disabled={disabled || (max !== undefined && current >= max)}
            onClick={() => stepBy(1)}
          >
            <Plus />
          </InputGroupButton>
        </InputGroupAddon>
      ) : null}
    </InputGroup>
  );
}

export { InputNumber };
export default InputNumber;
