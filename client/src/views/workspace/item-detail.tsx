"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import Button22, { DeleteConfirmPopover } from "@/components/shadcn-dashboard/button/button-22";
import { Button } from "@/components/ui/button";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateProject } from "@/api/projects/use-projects";
import {
  agoLabel,
  formatDate,
  useWorkspace,
} from "src/api/workspace/use-workspace";
import { useTasks, updateTask, removeTask } from "src/api/tasks/use-tasks";
import { useIssues, updateIssue, removeIssue } from "src/api/issues/use-issues";
import {
  projectTabFromParam,
  stageLabel,
} from "src/api/workspace/project-stages";
import { taskNo } from "src/api/workspace/task-no";
import type { WsTask, WsIssue } from "src/types/apps/workspace";
import { PeopleField } from "./people-field";
import {
  ItemPriorityMenu,
  ItemStatusValue,
  STATUS_LABEL,
  ISSUE_STATUS_LABEL,
} from "./item-fields";
import { cn } from "@/lib/utils";
import { InlineEdit } from "@/components/shadcn-dashboard/input/inline-edit";
import { CustomerProfileForm } from "./customer-profile-form";
import { ProductRequirementForm } from "./product-requirement-form";
import { PropertyRow, PropertiesPanel } from "./item-properties";
import { PmsProgress } from "@/components/shared/pms-progress";
import { Textarea } from "@/components/ui/textarea";
import {
  itemStatusFromProgress,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";
import { QuotationItemForm } from "./quotation-item-form";
import type { PricingEditor } from "./quotation-item-form";
import { PricingSummaryCard } from "./pricing-summary";
import type { QuotationSummary } from "@/api/quotations/calculation";
import { QuotationPreviewItem } from "./quotation-preview-item";
import { QuotationFeedbackItemForm } from "./quotation-feedback-item-form";
import { ExpenseItemForm } from "./expense-item-form";
import {
  DesignConfirmItemForm,
  DesignOrderItemForm,
  ProductArchiveItemForm,
  ProductBomItemForm,
  SampleOrderItemForm,
  SampleRequestItemForm,
} from "./sample-stage-item-form";

type Item = WsTask | WsIssue;
const isIssue = (item: Item): item is WsIssue => "number" in item;

/**
 * 事项详情页：任务与问题共用一套，1:1 还原线上 /issues/i12 的
 * 「面包屑 → 标题+状态/优先级 → Description/Activity → Properties」结构。
 * 路由：/issues/:id?kind=task|issue。
 */
export default function ItemDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { snap, zh, userName, projectName } = useWorkspace();
  const kind = params.get("kind") === "issue" ? "issue" : "task";
  const { tasks } = useTasks();
  const { issues } = useIssues();

  const item = useMemo<Item | undefined>(() => {
    const list: Item[] = kind === "issue" ? issues : tasks;
    return list.find((entry) => entry.id === id);
  }, [kind, tasks, issues, id]);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lostConfirmOpen, setLostConfirmOpen] = useState(false);
  const [formProgress, setFormProgress] = useState<ItemFormProgress | null>(null);
  const [quoteSummary, setQuoteSummary] = useState<QuotationSummary | null>(null);
  const [quoteImages, setQuoteImages] = useState<string[]>([]);
  const pricingEditorRef = useRef<PricingEditor | null>(null);
  useEffect(() => {
    setFormProgress(null);
    setQuoteImages([]);
  }, [id]);
  if (!item) {
    return (
      <div className="p-10 text-sm text-muted-foreground">{t("No items")}</div>
    );
  }

  const issue = isIssue(item) ? item : null;
  const quotationPreviewTask =
    !issue &&
    (item.action === "quotation-preview" ||
      item.title === "发送报价" ||
      item.title.toLowerCase() === "send quotation");
  const quotationTask =
    !issue &&
    !quotationPreviewTask &&
    (item.action === "quotation" ||
      item.title === "价格核算" ||
      item.title.toLowerCase() === "price calculation");
  const quotationFeedbackTask =
    !issue &&
    (item.action === "quotation-feedback" ||
      item.title === "报价反馈" ||
      item.title.toLowerCase() === "quotation feedback");
  const expenseTask =
    !issue &&
    (item.action === "expense" ||
      item.title === "收取样品费用" ||
      item.title.toLowerCase() === "collect sample fee");
  const sampleRequestTask =
    !issue && (item.action === "sample-request" || item.title === "提交样品登记");
  const designOrderTask =
    !issue &&
    (item.action === "design-order" ||
      ["下发设计单", "画图+渲染", "上传稿件", "安排3D打印", "移交模具店", "通知模种到厂"].includes(item.title));
  const designConfirmTask =
    !issue && (item.action === "design-confirm" || ["设计确认", "确认设计单"].includes(item.title));
  const sampleOrderTask =
    !issue &&
    (item.action === "sample-order" ||
      item.action === "sample-shipping" ||
      ["安排打样", "寄样"].includes(item.title));
  const productArchiveTask =
    !issue && (item.action === "product-archive" || item.title === "创建成品档案");
  const productBomTask =
    !issue && (item.action === "product-bom" || item.title === "创建成品装配清单");
  const designWorkType = item.title === "安排3D打印"
    ? "3d"
    : ["移交模具店", "通知模种到厂"].includes(item.title)
      ? "mold"
      : "design";
  /** 编号口径与项目详情/列表一致：任务 #T001（taskNo），问题 #Q{number}。 */
  const itemNo = issue
    ? `#Q${issue.number}`
    : taskNo(item as WsTask, tasks.filter((task) => task.projectId === item.projectId));
  const statusLabelMap = issue ? ISSUE_STATUS_LABEL : STATUS_LABEL;
  const projectId = item.projectId;
  const sourceTab = projectTabFromParam(params.get("tab"));
  const projectHref = `/projects/${projectId}${sourceTab ? `?tab=${sourceTab}` : ""}`;
  const stageHref = `/projects/${projectId}?tab=Sprints`;
  const sprintLabel = item.sprintId && (snap?.sprints ?? []).find((s) => s.id === item.sprintId)?.name;
  const stageName = item.sprintId ? stageLabel(item.sprintId as Parameters<typeof stageLabel>[0], zh) : null;
  const reporterId = issue?.reporterId ?? null;
  const createdAt = item.createdAt;
  const updatedAt = item.updatedAt;
  const update = (patch: Partial<Item>) => {
    if (issue) return updateIssue(item.id, patch as Parameters<typeof updateIssue>[1]);
    return updateTask(item.id, patch as Parameters<typeof updateTask>[1]);
  };
  const onDelete = async () => {
    if (issue) await removeIssue(item.id);
    else await removeTask(item.id);
    toast.success(t("Saved successfully"));
    navigate(-1);
  };
  const onLost = async () => {
    if (!projectId) return;
    try {
      await updateProject(projectId, { status: "lost" });
      toast.success(t("Project marked as lost"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  const content = (
    <div className="flex min-w-0 flex-1 flex-col gap-6 p-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/projects" />}>
              {t("Projects")}
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink
              render={
                <Link to={projectHref} />
              }
            >
              {projectName(projectId)}
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          {item.sprintId ? (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink
                  render={
                    <Link to={stageHref} />
                  }
                >
                  {stageName ?? t("Stage")}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          ) : null}
          <BreadcrumbItem>
            <BreadcrumbPage>{itemNo}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <InlineEdit
              as="h1"
              value={item.title}
              onCommit={(next) => next && void update({ title: next } as Partial<Item>)}
              className="text-detail-title font-semibold tracking-tight"
              label={t("Click to edit")}
            />
            <span className="text-sm font-medium text-blue-500">{itemNo}</span>
          </div>
          <InlineEdit
            as="p"
            value={item.description ?? ""}
            placeholder={t("No description")}
            onCommit={(next) => void update({ description: next } as Partial<Item>)}
            className="mt-1 max-w-2xl text-sm text-muted-foreground"
            label={t("Click to edit")}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="h-9! w-[70px]!"
            onClick={() => setLostConfirmOpen(true)}
          >
            {t("Lost order")}
          </Button>
          {item.mandatory !== true && item.fromDefaults !== true ? (
            <DeleteConfirmPopover
              open={confirmOpen}
              onOpenChange={setConfirmOpen}
              description={item.title}
              onConfirm={() => onDelete()}
            >
              <Button22 animated={false} />
            </DeleteConfirmPopover>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          {item.action === "contact" || item.action === "customer" ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <CustomerProfileForm taskId={item.id} onProgressChange={setFormProgress} />
            </section>
          ) : item.action === "product-requirement" ? (
            <section className="rounded-xl border border-border bg-card px-5 py-3">
              <ProductRequirementForm
                taskId={item.id}
                projectId={item.projectId}
                onProgressChange={setFormProgress}
              />
            </section>
          ) : quotationPreviewTask ? (
            <QuotationPreviewItem
              taskId={item.id}
              projectId={projectId}
              sent={item.status === "done" || item.status === "closed"}
              onProgressChange={setFormProgress}
            />
          ) : quotationTask ? (
            <QuotationItemForm
              taskId={item.id}
              projectId={projectId}
              customerId={snap?.projects?.find((project) => project.id === projectId)?.customerId}
              onProgressChange={setFormProgress}
              onSummaryChange={setQuoteSummary}
              onImagesChange={setQuoteImages}
              pricingEditorRef={pricingEditorRef}
            />
          ) : quotationFeedbackTask ? (
            <QuotationFeedbackItemForm
              taskId={item.id}
              projectId={projectId}
              customerId={snap?.projects?.find((project) => project.id === projectId)?.customerId}
              onProgressChange={setFormProgress}
            />
          ) : expenseTask ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <ExpenseItemForm
                taskId={item.id}
                projectId={projectId}
                customerId={snap?.projects?.find((project) => project.id === projectId)?.customerId}
                onProgressChange={setFormProgress}
              />
            </section>
          ) : sampleRequestTask ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <SampleRequestItemForm
                taskId={item.id}
                projectId={projectId}
                onProgressChange={setFormProgress}
              />
            </section>
          ) : designOrderTask ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <DesignOrderItemForm
                taskId={item.id}
                projectId={projectId}
                workType={designWorkType}
                onProgressChange={setFormProgress}
              />
            </section>
          ) : designConfirmTask ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <DesignConfirmItemForm
                taskId={item.id}
                projectId={projectId}
                onProgressChange={setFormProgress}
              />
            </section>
          ) : sampleOrderTask ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <SampleOrderItemForm
                taskId={item.id}
                projectId={projectId}
                mode={item.action === "sample-shipping" || item.title === "寄样" ? "shipping" : "sampling"}
                onProgressChange={setFormProgress}
              />
            </section>
          ) : productArchiveTask ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <ProductArchiveItemForm
                taskId={item.id}
                projectId={projectId}
                onProgressChange={setFormProgress}
              />
            </section>
          ) : productBomTask ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <ProductBomItemForm
                taskId={item.id}
                projectId={projectId}
                onProgressChange={setFormProgress}
              />
            </section>
          ) : (
            <section className="rounded-xl border border-border bg-card p-5">
              <ItemNoteForm
                key={item.id}
                initialValue={item.description}
                isIssue={Boolean(issue)}
                onProgressChange={setFormProgress}
                onSave={(description, status) =>
                  update({ description, status } as Partial<Item>)
                }
              />
            </section>
          )}
          <section className="rounded-xl border border-border bg-card">
            <h2 className="border-b border-border px-5 py-4 text-base font-semibold">
              {t("Activity")}
            </h2>
            <ul className="flex flex-col gap-4 px-5 py-4">
              <ActivityLine color="bg-blue-500" text={`${userName(reporterId)} ${t("Created by")}`} time={agoLabel(createdAt, zh ? "ch" : "en")} />
              <ActivityLine color="bg-teal-500" text={`${userName(item.assigneeId)} ${t("Assigned to")}`} time={agoLabel(updatedAt, zh ? "ch" : "en")} />
              <ActivityLine color="bg-orange-500" text={`${t(statusLabelMap[item.status])} ${t("is the current status")}`} time={agoLabel(updatedAt, zh ? "ch" : "en")} />
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <PropertiesPanel title={t("Properties")} collapsible>
          <div className="divide-y divide-border px-5">
            <PropertyRow label={t("Status")}>
              <ItemStatusValue value={item.status} labelMap={statusLabelMap} />
            </PropertyRow>
            {formProgress || item.status === "done" ? (
              <PropertyRow label={t("Progress")}>
                <PmsProgress
                  value={item.status === "done" ? 100 : formProgress?.percent ?? 0}
                  status={item.status === "done" ? "completed" : "active"}
                />
              </PropertyRow>
            ) : null}
            <PropertyRow label={t("Priority")}>
              <ItemPriorityMenu
                value={item.priority}
                onChange={(priority) => void update({ priority } as Partial<Item>)}
              />
            </PropertyRow>
            <PropertyRow label={t("Assignee")}>
              <PeopleField
                users={snap?.users ?? []}
                value={item.assigneeId}
                editable
                label={t("Assignee")}
                onChange={(next) => void update({ assigneeId: (next as string | null) ?? null } as Partial<Item>)}
              />
            </PropertyRow>
            {issue ? (
              <PropertyRow label={t("Created by")}>
                <PeopleField
                  users={snap?.users ?? []}
                  value={issue.reporterId}
                  editable
                  label={t("Created by")}
                  onChange={(next) => void update({ reporterId: (next as string | null) ?? null } as Partial<Item>)}
                />
              </PropertyRow>
            ) : null}
            <PropertyRow label={t("Project")}>{projectName(projectId)}</PropertyRow>
            <PropertyRow label={t("Stage")}>{stageName ?? "—"}</PropertyRow>
            {sprintLabel ? <PropertyRow label={t("Sprint")}>{sprintLabel}</PropertyRow> : null}
            {issue?.severity ? (
              <PropertyRow label={t("Severity")}>{t(issue.severity)}</PropertyRow>
            ) : null}
            <PropertyRow label={t("Created")}>
              {formatDate(createdAt, zh ? "ch" : "en", "full")}
            </PropertyRow>
            <PropertyRow label={t("Updated")}>{agoLabel(updatedAt, zh ? "ch" : "en")}</PropertyRow>
          </div>
        </PropertiesPanel>
          {quotationTask && quoteSummary ? (
            <PricingSummaryCard
              summary={quoteSummary}
              images={quoteImages}
              onEditRef={pricingEditorRef}
            />
          ) : null}
        </div>
      </div>

      <Dialog open={lostConfirmOpen} onOpenChange={setLostConfirmOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading">{t("Confirm lost order")}</DialogTitle>
            <DialogDescription>{t("Lost order description")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-t-0 bg-transparent">
            <DialogClose render={<Button variant="ghost" />}>{t("Cancel")}</DialogClose>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setLostConfirmOpen(false);
                void onLost();
              }}
            >
              {t("Confirm lost order action")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  return <div className="flex min-w-0 flex-1 flex-col">{content}</div>;
}

/** 无预设表单事项的默认录入框：填写即推进进度，保存后由公共状态逻辑决定完成状态。 */
function ItemNoteForm({
  initialValue,
  isIssue,
  onProgressChange,
  onSave,
}: {
  initialValue: string;
  isIssue: boolean;
  onProgressChange: (progress: ItemFormProgress) => void;
  onSave: (description: string, status: string) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(initialValue);
  const [submitting, setSubmitting] = useState(false);
  const progress = useItemFormProgress([value], onProgressChange);

  useEffect(() => setValue(initialValue), [initialValue]);

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const nextStatus = itemStatusFromProgress(progress);
      await onSave(value, nextStatus);
      toast.success(
        t(nextStatus === "done" ? (isIssue ? "Issue completed" : "Task completed") : "Saved successfully")
      );
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={t("Description")}
        className="min-h-32"
      />
      <div className="flex justify-end">
        <ButtonSaveDemo type="submit" loading={submitting}>
          {t("Save")}
        </ButtonSaveDemo>
      </div>
    </form>
  );
}

function ActivityLine({ color, text, time }: { color: string; text: string; time: string }) {
  return (
    <li className="flex items-start gap-3 text-sm">
      <span className={cn("mt-1.5 size-3 shrink-0 rounded-full", color)} />
      <span className="min-w-0 flex-1">{text}</span>
      <span className="shrink-0 text-xs text-muted-foreground">{time}</span>
    </li>
  );
}
