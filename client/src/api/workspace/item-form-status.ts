import { useEffect } from "react";

import { updateTask } from "@/api/tasks/use-tasks";

export type ItemFormProgress = {
  filled: number;
  total: number;
  percent: number;
};

const FORM_DRIVEN_ACTIONS = [
  "product-requirement", "contact", "customer", "quotation", "quotation-preview", "quotation-feedback", "expense",
  "sample-request", "design-order", "design-confirm", "sample-order", "sample-shipping",
  "product-archive", "product-bom",
] as const;

/** 带事项表单、状态由保存动作自动推进的操作类型。 */
export const isFormDrivenItemAction = (action?: string | null) =>
  !!action && (FORM_DRIVEN_ACTIONS as readonly string[]).includes(action);

const isFilled = (value: unknown): boolean => {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
};

/** 表单控件逐项计数：每个有内容的控件贡献一格进度。 */
export function measureItemFormProgress(values: unknown[]): ItemFormProgress {
  const total = values.length;
  const filled = values.filter(isFilled).length;
  return {
    filled,
    total,
    percent: total === 0 ? 0 : Math.round((filled / total) * 100),
  };
}

export function itemFormIntentFromProgress(
  progress: ItemFormProgress,
): "draft" | "completed" {
  return progress.total > 0 && progress.filled === progress.total
    ? "completed"
    : "draft";
}

export function itemStatusFromProgress(
  progress: ItemFormProgress,
): "done" | "in_progress" {
  return itemFormIntentFromProgress(progress) === "completed"
    ? "done"
    : "in_progress";
}

/** 保存成功后由系统写入任务状态，并沿用 updateTask 的阶段推进。 */
export async function syncItemFormStatus(
  taskId: string | undefined,
  progress: ItemFormProgress,
  statusOverride?: string,
) {
  if (!taskId) return null;
  const status = statusOverride ?? itemStatusFromProgress(progress);
  const percent = status === "done" ? 100 : Math.min(100, Math.max(0, progress.percent));
  await updateTask(taskId, { status, progress: percent });
  return status;
}

/** 表单值变化时同步进度给外层属性面板。 */
export function useItemFormProgress(
  values: unknown[],
  onProgressChange?: (progress: ItemFormProgress) => void,
): ItemFormProgress {
  const progress = measureItemFormProgress(values);
  useEffect(() => {
    onProgressChange?.(progress);
  }, [progress.filled, progress.total, progress.percent, onProgressChange]);
  return progress;
}
