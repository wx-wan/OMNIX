import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Workspace 进度唯一公共组件。
 * class 与层级逐项取自项目详情 / 阶段详情 / 客户详情的 1:1 DOM，
 * 提取后各页不再手写进度条；配色沿用既有蓝 / 青绿状态色板，不新增第二套色。
 */

const clamp = (value: number) =>
  Math.min(100, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));

/** 进度百分比文案的唯一格式：整数 + %。 */
export function progressText(value: number): string {
  return `${clamp(value)}%`;
}

const PROGRESS_COLOR: Record<string, string> = {
  completed: "bg-teal-400",
  on_hold: "bg-amber-300",
  active: "bg-blue-500",
};

const TONE: Record<
  "blue" | "teal",
  { track: string; indicator: string; value: string }
> = {
  blue: {
    track: "bg-blue-500/10",
    indicator: "bg-blue-500",
    value: "text-blue-500",
  },
  teal: {
    track: "bg-teal-400/10",
    indicator: "bg-teal-500",
    value: "text-foreground",
  },
};

/** Base UI Progress 的隐藏取值节点，保留以维持线上 DOM 结构一致。 */
function HiddenProgressValue() {
  return (
    <span
      role="presentation"
      style={{
        clipPath: "inset(50%)",
        overflow: "hidden",
        whiteSpace: "nowrap",
        border: 0,
        padding: 0,
        width: 1,
        height: 1,
        margin: 0,
        position: "fixed",
        top: 0,
        left: 0,
      }}
    >
      x
    </span>
  );
}

/** 列表单元格 / 属性行的紧凑进度：状态色进度条 + 右侧百分比。 */
export function PmsProgress({
  value,
  status,
  className,
}: {
  value: number;
  status?: string;
  className?: string;
}) {
  const percent = clamp(value);
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full transition-all",
            PROGRESS_COLOR[status ?? ""] ?? "bg-blue-500"
          )}
          style={{ insetInlineStart: 0, height: "inherit", width: `${percent}%` }}
        />
      </div>
      <HiddenProgressValue />
      <span className="w-9 text-right text-xs text-muted-foreground">
        {progressText(percent)}
      </span>
    </div>
  );
}

/**
 * 详情右栏 Progress 专用区。
 * variant="details" 用于项目 / 客户详情（蓝色），variant="stage" 用于阶段详情（青绿）。
 * children 承载进度提醒或天数提示，沿用原有区块间距。
 */
export function PmsProgressDetails({
  label,
  value,
  variant = "details",
  tone,
  children,
}: {
  label: ReactNode;
  value: number;
  variant?: "details" | "stage";
  tone?: "blue" | "teal";
  children?: ReactNode;
}) {
  const percent = clamp(value);
  const palette = TONE[tone ?? (variant === "stage" ? "teal" : "blue")];

  if (variant === "stage") {
    return (
      <div className="border-b border-border px-5 py-4">
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{label}</span>
          <span className={cn("font-medium", palette.value)}>
            {progressText(percent)}
          </span>
        </div>
        <div className={cn("h-1.5 w-full overflow-hidden rounded-full", palette.track)}>
          <div
            className={cn("h-full rounded-full transition-all", palette.indicator)}
            style={{ width: `${percent}%` }}
          />
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className="space-y-2 border-b border-border px-5 py-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={cn("text-sm font-medium", palette.value)}>
          {progressText(percent)}
        </span>
      </div>
      <div className="flex h-1.5 flex-wrap gap-3 [&>div]:h-1.5">
        <div
          className={cn(
            "relative flex h-1 w-full items-center overflow-x-hidden rounded-full",
            palette.track
          )}
        >
          <div
            className={cn("h-full transition-all", palette.indicator)}
            style={{ width: `${percent}%` }}
          />
        </div>
        <HiddenProgressValue />
      </div>
      {children}
    </div>
  );
}
