import { cn } from "@/lib/utils";

/** 行内编辑公共视觉：只保留底部一条直线，无圆角框、无 focus ring。 */
export const lineEditSurfaceClassName = cn(
  "rounded-none!",
  "border-x-0! border-y-0! border-b!",
  "bg-transparent! shadow-none!",
  "focus-visible:ring-0! focus-visible:ring-offset-0! focus-visible:shadow-none!"
);

/** 复用 shadcn Input 的行为，仅覆盖其圆角盒子样式。 */
export const lineInputClassName = cn(
  lineEditSurfaceClassName,
  "border-b-input!",
  "focus-visible:border-b-input!",
  "px-0!"
);
