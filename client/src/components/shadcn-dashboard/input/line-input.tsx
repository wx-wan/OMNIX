"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { lineInputClassName } from "./line-edit-styles";

export type LineInputProps = React.ComponentProps<"input">;

/** 标题/描述等行内字段的公共编辑态输入框。 */
export function LineInput({ className, ...props }: LineInputProps) {
  return <Input {...props} className={cn(lineInputClassName, className)} />;
}
