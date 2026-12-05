import type { WsIssue, WsTask } from "src/types/apps/workspace";

const DONE_STATUSES = ["done", "closed", "completed"];
const isDone = (status: string) => DONE_STATUSES.includes(status);
const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** 单个任务进度：完成态恒为 100%，未完成读取表单回写的百分比。 */
export function taskProgress(task: Pick<WsTask, "status" | "progress">): number {
  if (isDone(task.status)) return 100;
  return clamp(Number(task.progress ?? 0));
}

/**
 * 进度口径唯一来源：所有任务/问题进度的平均值。
 * 任务读取表单回写的百分比，完成态恒 100；问题无百分比表单，按完成态计 0/100。
 * 阶段、Sprint、客户、项目、团队页统一复用，避免 done/total 与百分比两套算法。
 */
export function itemsProgress(tasks: WsTask[], issues: WsIssue[] = []): number {
  const values = [
    ...tasks.map((task) => taskProgress(task)),
    ...issues.map((issue) => (isDone(issue.status) ? 100 : 0)),
  ];
  if (!values.length) return 0;
  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}

/** 阶段 / Sprint 总进度：范围内所有任务进度的平均值。 */
export function stageTaskProgress(tasks: WsTask[]): number {
  return itemsProgress(tasks);
}

/** 项目进度：按 projectId 过滤后的所有任务/问题进度平均值。 */
export function projectProgress(
  projectId: string,
  tasks: WsTask[],
  issues: WsIssue[]
): number {
  return itemsProgress(
    tasks.filter((task) => task.projectId === projectId),
    issues.filter((issue) => issue.projectId === projectId)
  );
}

/** 项目计数：任务与问题各自的总数/完成数，供状态推导使用。 */
export function projectCounts(
  projectId: string,
  tasks: WsTask[],
  issues: WsIssue[]
) {
  const scopedTasks = tasks.filter((task) => task.projectId === projectId);
  const scopedIssues = issues.filter((issue) => issue.projectId === projectId);
  return {
    total: scopedTasks.length + scopedIssues.length,
    done: scopedTasks.filter((t) => isDone(t.status)).length +
      scopedIssues.filter((i) => isDone(i.status)).length,
  };
}
