import * as React from "react";
import { Command as CommandPrimitive } from "cmdk";
import { Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type Option = {
  value: string;
  label: string;
  disable?: boolean;
};

export interface MultipleSelectorProps {
  /** 受控选中项。 */
  value?: Option[];
  /** 非受控初始选中项。 */
  defaultValue?: Option[];
  onChange?: (value: Option[]) => void;
  /** 可选项。 */
  defaultOptions?: Option[];
  placeholder?: string;
  className?: string;
  emptyIndicator?: React.ReactNode;
  commandProps?: {
    label?: string;
  };
  /** 最多可选数量。 */
  maxCount?: number;
  hideClearAllButton?: boolean;
  onSearch?: (value: string) => void;
  onOpen?: (open: boolean) => void;
}

/**
 * 下拉多选（shadcn select-06 规格）：
 * 触发器是带边框的容器，内部为「已选标签 + 搜索输入 + 右上角清空按钮」，
 * 展开后在下拉面板中勾选，勾选不关闭面板。
 * 面板与选项复用单选 Select 的样式契约（cn-select-content / cn-select-item）：
 * 面板与触发器等宽，选项高亮用 accent 底色，已选项右侧带对勾。
 */
const MultipleSelector = ({
  value,
  defaultValue,
  onChange,
  defaultOptions = [],
  placeholder,
  className,
  emptyIndicator,
  commandProps,
  maxCount,
  hideClearAllButton = false,
  onSearch,
  onOpen,
}: MultipleSelectorProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [internalValue, setInternalValue] = React.useState<Option[]>(
    defaultValue ?? [],
  );
  const [activeValue, setActiveValue] = React.useState("");
  const [highlightEnabled, setHighlightEnabled] = React.useState(false);
  const selected = value ?? internalValue;

  const commit = (next: Option[]) => {
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
  };

  const toggle = (option: Option) => {
    if (option.disable) return;
    const exists = selected.some((item) => item.value === option.value);
    if (exists) {
      commit(selected.filter((item) => item.value !== option.value));
      return;
    }
    if (maxCount !== undefined && selected.length >= maxCount) return;
    commit([...selected, option]);
  };

  const isSelected = (option: Option) =>
    selected.some((item) => item.value === option.value);

  return (
    <CommandPrimitive
      label={commandProps?.label}
      value={activeValue}
      onValueChange={(next) => {
        if (highlightEnabled) setActiveValue(next);
      }}
      onKeyDownCapture={(event) => {
        if (["ArrowDown", "ArrowUp", "Home", "End", "Enter"].includes(event.key)) {
          setHighlightEnabled(true);
        }
      }}
      className={cn("w-full", className)}
    >
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) {
            setActiveValue("");
            setHighlightEnabled(false);
          }
          setOpen(next);
          onOpen?.(next);
        }}
      >
        <PopoverTrigger
          nativeButton={false}
          render={
            <div className="border-input focus-within:border-ring focus-within:ring-ring/50 relative min-h-[38px] w-full rounded-md border pr-9 text-sm transition-[color,box-shadow] outline-none focus-within:ring-[3px] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50" />
          }
        >
          <div className="flex flex-wrap gap-1">
            {selected.map((option) => (
              <span
                key={option.value}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-xs font-normal text-foreground"
              >
                {option.label}
                <button
                  type="button"
                  aria-label={`${t("Remove")} ${option.label}`}
                  className="rounded-sm text-muted-foreground/80 transition-colors hover:text-foreground"
                  onClick={(event) => {
                    event.stopPropagation();
                    commit(
                      selected.filter((item) => item.value !== option.value),
                    );
                  }}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <CommandPrimitive.Input
              placeholder={selected.length === 0 ? placeholder : undefined}
              onValueChange={(next) => {
                setHighlightEnabled(true);
                setActiveValue("");
                onSearch?.(next);
              }}
              className="placeholder:text-muted-foreground/70 flex-1 bg-transparent px-3 py-2 outline-hidden disabled:cursor-not-allowed"
            />
            {!hideClearAllButton ? (
              <button
                type="button"
                aria-label={t("Clear all")}
                className={cn(
                  "text-muted-foreground/80 hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 absolute top-0 right-0 flex size-9 items-center justify-center rounded-md border border-transparent transition-[color,box-shadow] outline-none focus-visible:ring-[3px]",
                  selected.length === 0 && "hidden",
                )}
                onClick={(event) => {
                  event.stopPropagation();
                  commit([]);
                }}
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="cn-select-content w-(--anchor-width)! min-w-36 max-h-(--available-height) overflow-x-hidden overflow-y-auto p-0! gap-0!"
        >
          <CommandPrimitive.List
            className="outline-none"
            onPointerMoveCapture={() => setHighlightEnabled(true)}
          >
            <CommandPrimitive.Empty className="py-6 text-center text-sm">
              {emptyIndicator}
            </CommandPrimitive.Empty>
            <CommandPrimitive.Group>
              {defaultOptions.map((option) => (
                <CommandPrimitive.Item
                  key={option.value}
                  value={option.value}
                  keywords={[option.label]}
                  disabled={option.disable}
                  onSelect={() => toggle(option)}
                  className={cn(
                    "cn-select-item relative flex w-full cursor-default items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden select-none",
                    "focus:bg-accent focus:text-accent-foreground",
                    highlightEnabled &&
                      "data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground",
                    "data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50",
                    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
                  )}
                >
                  <span className="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
                    {option.label}
                  </span>
                  <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                    {isSelected(option) ? <Check /> : null}
                  </span>
                </CommandPrimitive.Item>
              ))}
            </CommandPrimitive.Group>
          </CommandPrimitive.List>
        </PopoverContent>
      </Popover>
    </CommandPrimitive>
  );
};

export { MultipleSelector };
export default MultipleSelector;
