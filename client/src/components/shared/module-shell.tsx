import type { ReactNode } from "react";

/**
 * 全站模块页面统一框架：工作区与 apps 共用同一套外边框/内边距/标题结构。
 * class 与层级逐字取自 PmsPage（DESIGN.md 页面根契约），保证新增模块无需另造壳。
 */
export function ModuleShell({
  title,
  count,
  segmented,
  children,
  embedded,
}: {
  title?: ReactNode;
  count?: ReactNode;
  segmented?: ReactNode;
  children: ReactNode;
  /** 嵌入详情 tab 时去掉外框与标题，只保留内容区。 */
  embedded?: boolean;
}) {
  if (embedded) return <div className="flex min-w-0 flex-1 flex-col">{children}</div>;
  const showHeader = title !== undefined || count !== undefined || segmented !== undefined;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 rounded-xl bg-background p-6">
      {showHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {title !== undefined ? <h1 className="text-xl font-semibold">{title}</h1> : null}
            {count !== undefined ? <p className="text-sm text-muted-foreground">{count}</p> : null}
          </div>
          {segmented ? <div className="flex items-center gap-2">{segmented}</div> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export default ModuleShell;
