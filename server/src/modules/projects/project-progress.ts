type StatusedItem = { status: string };
type ProgressTask = StatusedItem & { progress?: number | null };

const DONE_STATUSES = ["done", "closed", "completed"];

export const isDoneStatus = (status: string) => DONE_STATUSES.includes(status);

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

/** 任务进度：完成态恒为 100%，未完成读取表单回写的百分比。 */
export function taskProgress(task: ProgressTask): number {
  if (isDoneStatus(task.status)) return 100;
  return clamp(Number(task.progress ?? 0));
}

/** 项目进度口径：所有任务/问题进度的平均值；问题无百分比表单，按完成态计 0/100。 */
export function projectProgressFromItems(
  tasks: ProgressTask[],
  issues: StatusedItem[],
): number {
  const values = [
    ...tasks.map((task) => taskProgress(task)),
    ...issues.map((issue) => (isDoneStatus(issue.status) ? 100 : 0)),
  ];
  if (!values.length) return 0;
  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}
