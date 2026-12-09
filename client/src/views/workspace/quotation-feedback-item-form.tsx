"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import InputNumber, { formatCurrency } from "@/components/ui/input-number";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import {
  findQuotationForTask,
  useQuotations,
  type QuotationRecord,
} from "@/api/quotations/use-quotations";
import { useQuotationLines, type QuotationLineRecord } from "@/api/quotations/use-quotation-lines";
import {
  APPROVAL_STATUSES,
  COMPETITIONS,
  DELIVERY_FEEDBACKS,
  FEEDBACK_RESULTS,
  FEEDBACK_STATUSES,
  FINAL_RESULTS,
  LOSS_REASONS,
  MOQ_FEEDBACKS,
  PACKAGING_FEEDBACKS,
  PRICE_FEEDBACKS,
  PRODUCT_FEEDBACKS,
  createQuotationFeedback,
  createQuotationSalesOrder,
  useQuotationFeedbacks,
  useQuotationRevisions,
  type ApprovalStatus,
  type Competition,
  type DeliveryFeedback,
  type FeedbackResult,
  type FeedbackStatus,
  type FinalResult,
  type LossReason,
  type MoqFeedback,
  type PackagingFeedback,
  type PriceFeedback,
  type ProductFeedback,
  type QuotationFeedbackInput,
  type QuotationFeedbackLineRecord,
  type QuotationFeedbackMutationResult,
  type QuotationFeedbackResponse,
} from "@/api/quotations/use-quotation-feedback";
import { CURRENT_USER_ID } from "src/api/workspace/constants";
import {
  formatDate,
  useWorkspace,
} from "src/api/workspace/use-workspace";
import {
  itemFormIntentFromProgress,
  syncItemFormStatus,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";
import { PeopleField } from "./people-field";

/** 与 QuotationItemForm / QuotationPreviewItem 保持同一组入参，便于事项详情统一分派。 */
export type QuotationFeedbackItemFormProps = {
  taskId?: string;
  projectId?: string;
  customerId?: string | null;
  onProgressChange?: (progress: ItemFormProgress) => void;
};

type FeedbackLineDraft = {
  key: string;
  quotationLineId: string;
  productName: string;
  priceFeedback: string;
  productFeedback: string;
  moqFeedback: string;
  deliveryFeedback: string;
  packagingFeedback: string;
  targetPrice: number | null;
  targetQuantity: number | null;
  modificationRequirement: string;
  finalResult: string;
  finalQuantity: number | null;
  finalPrice: number | null;
  lossReason: string;
  competitor: string;
  note: string;
};

type BooleanEvaluationKey =
  | "needReprice"
  | "needEngineering"
  | "needResample"
  | "adjustMaterial"
  | "adjustProcess"
  | "adjustPackage"
  | "specialPrice";

type EvaluationDraft = {
  needReprice: boolean;
  needEngineering: boolean;
  needResample: boolean;
  adjustMaterial: boolean;
  adjustProcess: boolean;
  adjustPackage: boolean;
  specialPrice: boolean;
  preliminaryReason: string;
  businessAnalysis: string;
  supervisorOpinion: string;
  grossMargin: number | null;
};

type FeedbackDraft = {
  id?: string;
  draft: boolean;
  sourceTaskId: string;
  status: string;
  result: string;
  feedbackTime: string;
  competition: string;
  customerFeedback: string;
  nextAction: string;
  nextFollowUpAt: string;
  ownerId: string;
  createdById: string;
  evaluation: EvaluationDraft;
  lines: FeedbackLineDraft[];
};

type OptionKind =
  | "feedbackStatus"
  | "result"
  | "priceFeedback"
  | "productFeedback"
  | "moqFeedback"
  | "deliveryFeedback"
  | "packagingFeedback"
  | "competition"
  | "finalResult"
  | "lossReason"
  | "approvalStatus";

type SelectOption = { value: string; label: string };

const EMPTY_OPTION = "__unset__";

const localDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const toDateInputValue = (value?: string | null) => value?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? "";

const todayPlusDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDate(date);
};

const cleanText = (value: string | null | undefined) =>
  value?.trim() ? value.trim() : undefined;
const cleanCode = <T extends string>(value: string): T | undefined =>
  value ? (value as T) : undefined;
const cleanNumber = (value: number | null) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
}) {
  const { t } = useTranslation();
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select
        value={value || EMPTY_OPTION}
        onValueChange={(next) => onChange(next && next !== EMPTY_OPTION ? next : "")}
      >
        <SelectTrigger className="h-8 w-full">
          <SelectValue>{options.find((option) => option.value === value)?.label ?? placeholder ?? t("Not specified")}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={EMPTY_OPTION}>{placeholder ?? t("Not specified")}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function lineDraftFromQuotationLine(line: QuotationLineRecord): FeedbackLineDraft {
  return {
    key: line.id,
    quotationLineId: line.id,
    productName: line.name ?? "",
    priceFeedback: "",
    productFeedback: "",
    moqFeedback: "",
    deliveryFeedback: "",
    packagingFeedback: "",
    targetPrice: null,
    targetQuantity: null,
    modificationRequirement: "",
    finalResult: "",
    finalQuantity: null,
    finalPrice: null,
    lossReason: "",
    competitor: "",
    note: "",
  };
}

function lineDraftFromRecord(
  line: QuotationFeedbackLineRecord,
  fallbackProductName?: string,
): FeedbackLineDraft {
  const quotationLineId = line.quotationLineId ?? "";
  return {
    key: quotationLineId || line.id || Math.random().toString(36).slice(2),
    quotationLineId,
    productName: line.productName ?? fallbackProductName ?? "",
    priceFeedback: line.priceFeedback ?? "",
    productFeedback: line.productFeedback ?? "",
    moqFeedback: line.moqFeedback ?? "",
    deliveryFeedback: line.deliveryFeedback ?? "",
    packagingFeedback: line.packagingFeedback ?? "",
    targetPrice: typeof line.targetPrice === "number" ? line.targetPrice : null,
    targetQuantity: typeof line.targetQuantity === "number" ? line.targetQuantity : null,
    modificationRequirement: line.modificationRequirement ?? "",
    finalResult: line.finalResult ?? "",
    finalQuantity: typeof line.finalQuantity === "number" ? line.finalQuantity : null,
    finalPrice: typeof line.finalPrice === "number" ? line.finalPrice : null,
    lossReason: line.lossReason ?? "",
    competitor: line.competitor ?? "",
    note: line.note ?? "",
  };
}

function draftFromRecord(
  record: QuotationFeedbackResponse,
  lineNames: Map<string, string>,
): FeedbackDraft {
  const evaluation = record.evaluation ?? {};
  const followUp = record.followUps?.[0];
  return {
    id: record.id,
    draft: record.draft === true,
    sourceTaskId: record.sourceTaskId ?? "",
    status: record.status ?? "unfed",
    result: record.result ?? "pending",
    feedbackTime: toDateInputValue(record.feedbackTime),
    competition: record.competition ?? "",
    customerFeedback: record.customerFeedback ?? "",
    nextAction: followUp?.content ?? followUp?.note ?? followUp?.next ?? "",
    nextFollowUpAt: toDateInputValue(record.nextFollowUpAt),
    ownerId: record.ownerId ?? "",
    createdById: record.createdById ?? CURRENT_USER_ID,
    evaluation: {
      needReprice: evaluation.needReprice === true,
      needEngineering: evaluation.needEngineering === true,
      needResample: evaluation.needResample === true,
      adjustMaterial: evaluation.adjustMaterial === true,
      adjustProcess: evaluation.adjustProcess === true,
      adjustPackage: evaluation.adjustPackage === true,
      specialPrice: evaluation.specialPrice === true,
      preliminaryReason: evaluation.preliminaryReason ?? "",
      businessAnalysis: evaluation.businessAnalysis ?? "",
      supervisorOpinion: evaluation.supervisorOpinion ?? "",
      grossMargin: typeof evaluation.grossMargin === "number" ? evaluation.grossMargin : null,
    },
    lines: (record.lines ?? []).map((line) =>
      lineDraftFromRecord(line, lineNames.get(line.quotationLineId ?? "")),
    ),
  };
}

const readFiniteNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

/** 优先取报价核算快照里的 margin；没有时按单价/成本的加权毛利率回退。 */
function deriveGrossMargin(quotation: QuotationRecord | undefined, lines: QuotationLineRecord[]) {
  const calculation = (quotation?.calculation ?? {}) as Record<string, unknown>;
  const exTaxPrice = readFiniteNumber(calculation.exTaxPrice);
  const totalCost = readFiniteNumber(calculation.totalCost);
  if (exTaxPrice !== null && exTaxPrice > 0 && totalCost !== null) {
    return (exTaxPrice - totalCost) / exTaxPrice;
  }
  const grossMargin = readFiniteNumber(calculation.grossMargin);
  if (grossMargin !== null) return grossMargin;
  const priced = lines.filter((line) => (line.unitPrice ?? 0) > 0 && (line.unitCost ?? 0) >= 0);
  if (!priced.length) return null;
  const amount = priced.reduce((sum, line) => sum + (line.unitPrice ?? 0), 0);
  if (amount <= 0) return null;
  return priced.reduce(
    (sum, line) =>
      sum + ((line.unitPrice ?? 0) - (line.unitCost ?? 0)) / (line.unitPrice ?? 1) * (line.unitPrice ?? 0),
    0,
  ) / amount;
}

function emptyDraft(
  taskId: string | undefined,
  lines: QuotationLineRecord[],
  quotation: QuotationRecord | undefined,
): FeedbackDraft {
  return {
    draft: true,
    sourceTaskId: taskId ?? "",
    status: "unfed",
    result: "pending",
    feedbackTime: localDate(new Date()),
    competition: "none",
    customerFeedback: "",
    nextAction: "",
    nextFollowUpAt: todayPlusDays(5),
    ownerId: CURRENT_USER_ID,
    createdById: CURRENT_USER_ID,
    evaluation: {
      needReprice: false,
      needEngineering: false,
      needResample: false,
      adjustMaterial: false,
      adjustProcess: false,
      adjustPackage: false,
      specialPrice: false,
      preliminaryReason: "",
      businessAnalysis: "",
      supervisorOpinion: "",
      grossMargin: deriveGrossMargin(quotation, lines),
    },
    lines: lines.map(lineDraftFromQuotationLine),
  };
}

function buildPayload(draft: FeedbackDraft, isDraft: boolean): QuotationFeedbackInput {
  const followUps = draft.nextAction.trim()
    ? [
        {
          content: draft.nextAction.trim(),
          dueAt: draft.nextFollowUpAt || undefined,
          ownerId: draft.ownerId || undefined,
        },
      ]
    : undefined;
  return {
    draft: isDraft,
    sourceTaskId: draft.sourceTaskId || undefined,
    status: cleanCode<FeedbackStatus>(draft.status) ?? "unfed",
    result: cleanCode<FeedbackResult>(draft.result) ?? "pending",
    feedbackTime: draft.feedbackTime || undefined,
    competition: cleanCode<Competition>(draft.competition),
    customerFeedback: cleanText(draft.customerFeedback),
    nextFollowUpAt: draft.nextFollowUpAt || undefined,
    ownerId: draft.ownerId || undefined,
    createdById: draft.createdById || CURRENT_USER_ID,
    evaluation: {
      needReprice: draft.evaluation.needReprice,
      needEngineering: draft.evaluation.needEngineering,
      needResample: draft.evaluation.needResample,
      adjustMaterial: draft.evaluation.adjustMaterial,
      adjustProcess: draft.evaluation.adjustProcess,
      adjustPackage: draft.evaluation.adjustPackage,
      specialPrice: draft.evaluation.specialPrice,
      preliminaryReason: cleanText(draft.evaluation.preliminaryReason),
      businessAnalysis: cleanText(draft.evaluation.businessAnalysis),
      supervisorOpinion: cleanText(draft.evaluation.supervisorOpinion),
      grossMargin: cleanNumber(draft.evaluation.grossMargin),
    },
    lines: draft.lines.map((line) => ({
      quotationLineId: line.quotationLineId,
      productName: cleanText(line.productName),
      priceFeedback: cleanCode<PriceFeedback>(line.priceFeedback),
      productFeedback: cleanCode<ProductFeedback>(line.productFeedback),
      moqFeedback: cleanCode<MoqFeedback>(line.moqFeedback),
      deliveryFeedback: cleanCode<DeliveryFeedback>(line.deliveryFeedback),
      packagingFeedback: cleanCode<PackagingFeedback>(line.packagingFeedback),
      targetPrice: cleanNumber(line.targetPrice),
      targetQuantity: cleanNumber(line.targetQuantity),
      modificationRequirement: cleanText(line.modificationRequirement),
      finalResult: cleanCode<FinalResult>(line.finalResult),
      finalQuantity: cleanNumber(line.finalQuantity),
      finalPrice: cleanNumber(line.finalPrice),
      lossReason: cleanCode<LossReason>(line.lossReason),
      competitor: cleanText(line.competitor),
      note: cleanText(line.note),
    })),
    followUps,
  };
}

function unwrapFeedbackResult(result: QuotationFeedbackMutationResult): QuotationFeedbackResponse | null {
  if (!result) return null;
  if (Array.isArray(result)) return result[0] ?? null;
  if ("feedback" in result && result.feedback) return result.feedback;
  if ("record" in result && result.record) return result.record;
  return result as QuotationFeedbackResponse;
}

function notifyFeedbackEffects(
  result: QuotationFeedbackResponse | null,
  t: (key: string) => string,
) {
  if (!result) return;
  const revision =
    result.generatedRevision ??
    (typeof result.newRevision === "object" ? result.newRevision : null) ??
    result.revision;
  if (revision) {
    const detail = revision.number ?? String(revision.version ?? revision.id ?? "");
    toast.success(t("New quotation revision generated"), detail ? { description: detail } : undefined);
  }
  const tasks =
    result.generatedTasks ?? result.createdTasks ?? result.pricingTasks ?? [];
  if (tasks?.length) {
    toast.info(t("Repricing task generated"), {
      description: `${tasks.length} ${t("Tasks")}`,
    });
  }
  const approvalRequired =
    result.pendingApproval ||
    result.approvalRequired ||
    result.approvalStatus === "pending";
  if (approvalRequired) {
    toast.warning(t("Special price pending approval"), {
      description: t("Approval status"),
    });
  }
}

const targetPriceOf = (record: QuotationFeedbackResponse) => {
  const value = record.lines?.find((line) => typeof line.targetPrice === "number")?.targetPrice;
  return typeof value === "number" ? value : null;
};

const nextStepOf = (record: QuotationFeedbackResponse) => {
  const followUp = record.followUps?.[0];
  return followUp?.content ?? followUp?.note ?? followUp?.next ?? "";
};

export function QuotationFeedbackItemForm({
  taskId,
  projectId,
  onProgressChange,
}: QuotationFeedbackItemFormProps) {
  const { t } = useTranslation();
  const { snap, zh } = useWorkspace();
  const { quotations, isLoading: quotationsLoading, mutate: mutateQuotations } = useQuotations();
  const linked = useMemo(
    () => findQuotationForTask(quotations, taskId, projectId),
    [quotations, taskId, projectId],
  );
  const {
    data: serverLines,
    isLoading: linesLoading,
    error: linesError,
  } = useQuotationLines(linked?.id ?? null);
  const {
    data: feedbacks,
    isLoading: feedbacksLoading,
    error: feedbacksError,
    mutate: mutateFeedbacks,
  } = useQuotationFeedbacks(linked?.id ?? null);
  const { mutate: mutateRevisions } = useQuotationRevisions(linked?.id ?? null);

  const [draft, setDraft] = useState<FeedbackDraft | null>(null);
  const [openGroups, setOpenGroups] = useState<string[]>(["customer"]);
  const [submitting, setSubmitting] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const submittingRef = useRef(false);
  const initializedRef = useRef("");

  const lineNames = useMemo(
    () => new Map((serverLines ?? []).map((line) => [line.id, line.name])),
    [serverLines],
  );

  useEffect(() => {
    initializedRef.current = "";
    setDraft(null);
  }, [linked?.id, taskId]);

  useEffect(() => {
    if (!linked || quotationsLoading || feedbacksLoading || linesLoading) return;
    const initKey = `${linked.id}:${taskId ?? ""}`;
    if (initializedRef.current === initKey) return;
    initializedRef.current = initKey;
    const draftRecord = feedbacks?.find((row) => row.draft === true)
      ?? feedbacks?.find((row) => row.status === "unfed");
    const baseLines = serverLines ?? [];
    if (draftRecord) {
      const restored = draftFromRecord(draftRecord, lineNames);
      setDraft({
        ...restored,
        lines: restored.lines.length ? restored.lines : baseLines.map(lineDraftFromQuotationLine),
      });
    } else {
      setDraft(emptyDraft(taskId, baseLines, linked));
    }
  }, [linked, taskId, quotationsLoading, feedbacksLoading, linesLoading, feedbacks, serverLines, lineNames]);

  const optionLists = useMemo<Record<OptionKind, SelectOption[]>>(
    () => ({
      feedbackStatus: FEEDBACK_STATUSES.map((value) => ({
        value,
        label: t(`Feedback status: ${value}`),
      })),
      result: FEEDBACK_RESULTS.map((value) => ({
        value,
        label: t(`Feedback result: ${value}`),
      })),
      priceFeedback: PRICE_FEEDBACKS.map((value) => ({
        value,
        label: t(`Price feedback: ${value}`),
      })),
      productFeedback: PRODUCT_FEEDBACKS.map((value) => ({
        value,
        label: t(`Product feedback: ${value}`),
      })),
      moqFeedback: MOQ_FEEDBACKS.map((value) => ({
        value,
        label: t(`MOQ feedback: ${value}`),
      })),
      deliveryFeedback: DELIVERY_FEEDBACKS.map((value) => ({
        value,
        label: t(`Delivery feedback: ${value}`),
      })),
      packagingFeedback: PACKAGING_FEEDBACKS.map((value) => ({
        value,
        label: t(`Packaging feedback: ${value}`),
      })),
      competition: COMPETITIONS.map((value) => ({
        value,
        label: t(`Competition: ${value}`),
      })),
      finalResult: FINAL_RESULTS.map((value) => ({
        value,
        label: t(`Line result: ${value}`),
      })),
      lossReason: LOSS_REASONS.map((value) => ({
        value,
        label: t(`Loss reason: ${value}`),
      })),
      approvalStatus: APPROVAL_STATUSES.map((value) => ({
        value,
        label: t(`Approval status: ${value}`),
      })),
    }),
    [t],
  );

  const labelOf = (kind: OptionKind, value?: string | null) => {
    if (!value) return t("Not specified");
    return optionLists[kind].find((option) => option.value === value)?.label ?? value;
  };

  const progressValues = useMemo(() => {
    if (!draft) return [];
    return [
      draft.status,
      draft.result,
      draft.customerFeedback,
      draft.feedbackTime,
      draft.evaluation.preliminaryReason,
      draft.evaluation.businessAnalysis,
      draft.nextAction,
      draft.nextFollowUpAt,
      draft.ownerId,
      ...draft.lines.flatMap((line) => [
        line.priceFeedback,
        line.productFeedback,
        line.moqFeedback,
        line.deliveryFeedback,
        line.packagingFeedback,
        line.finalResult,
      ]),
    ];
  }, [draft]);
  const progress = useItemFormProgress(progressValues, onProgressChange);

  const history = useMemo(
    () =>
      (feedbacks ?? [])
        .filter((row) => row.id !== draft?.id && row.draft !== true)
        .sort((a, b) => {
          const roundDiff = (b.round ?? 0) - (a.round ?? 0);
          if (roundDiff) return roundDiff;
          return new Date(b.createdAt ?? b.submittedAt ?? b.feedbackTime ?? 0).getTime()
            - new Date(a.createdAt ?? a.submittedAt ?? a.feedbackTime ?? 0).getTime();
        }),
    [feedbacks, draft?.id],
  );

  const patchDraft = (patch: Partial<FeedbackDraft>) =>
    setDraft((previous) => (previous ? { ...previous, ...patch } : previous));

  const patchEvaluation = (patch: Partial<EvaluationDraft>) =>
    setDraft((previous) =>
      previous
        ? { ...previous, evaluation: { ...previous.evaluation, ...patch } }
        : previous,
    );

  const patchLine = (key: string, patch: Partial<FeedbackLineDraft>) =>
    setDraft((previous) =>
      previous
        ? {
            ...previous,
            lines: previous.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
          }
        : previous,
    );

  const submit = async (isDraft: boolean) => {
    if (!linked || !draft || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const created = await createQuotationFeedback(linked.id, buildPayload(draft, isDraft));
      const result = unwrapFeedbackResult(created);
      notifyFeedbackEffects(result, t);
      await Promise.all([
        mutateFeedbacks(),
        mutateRevisions(),
        mutateQuotations(),
        ...(isDraft
          ? []
          : [
              syncItemFormStatus(
                taskId,
                progress,
                itemFormIntentFromProgress(progress) === "completed" ? "done" : "in_progress",
              ),
            ]),
      ]);
      if (result) {
        const restored = draftFromRecord(result, lineNames);
        setDraft({
          ...restored,
          lines: restored.lines.length ? restored.lines : draft.lines,
        });
      } else {
        setDraft((previous) => (previous ? { ...previous, draft: isDraft } : previous));
      }
      toast.success(isDraft ? t("Feedback draft saved") : t("Feedback submitted"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const wonLines = draft?.lines.filter(
    (line) =>
      line.finalResult === "won" || (Number(line.finalQuantity) > 0 && Number(line.finalPrice) > 0),
  ) ?? [];
  const canGenerateOrder =
    !!draft && ["won", "partial_won"].includes(draft.result) && wonLines.length > 0;

  const generateOrder = async () => {
    if (!linked || !draft || ordering) return;
    setOrdering(true);
    try {
      const order = await createQuotationSalesOrder(linked.id, draft.id ? { feedbackId: draft.id } : {});
      await Promise.all([mutateFeedbacks(), mutateRevisions(), mutateQuotations()]);
      toast.success(t("Sales order generated"), {
        description: order.number ?? order.id,
      });
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setOrdering(false);
    }
  };

  if (quotationsLoading || feedbacksLoading || linesLoading) return <Loading className="min-h-40" />;

  if (!linked) {
    return (
      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-base font-semibold">{t("Quotation feedback")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("No linked quotation")}</p>
      </section>
    );
  }

  if (feedbacksError || linesError) {
    return (
      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-base font-semibold">{t("Quotation feedback")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("Operation failed")}</p>
      </section>
    );
  }

  if (!draft) return <Loading className="min-h-40" />;

  const evaluationFlags: Array<{ key: BooleanEvaluationKey; label: string }> = [
    { key: "needReprice", label: t("Need repricing") },
    { key: "needEngineering", label: t("Need engineering") },
    { key: "needResample", label: t("Need resampling") },
    { key: "adjustMaterial", label: t("Adjust material") },
    { key: "adjustProcess", label: t("Adjust process") },
    { key: "adjustPackage", label: t("Adjust package") },
    { key: "specialPrice", label: t("Special price") },
  ];

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(false);
      }}
    >
      <section className="rounded-xl border border-border bg-card px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t("Linked quotation")}</span>
            <span className="truncate font-medium">{linked.number}</span>
          </div>
          <span className="text-xs text-muted-foreground">{t("Quotation feedback")}</span>
        </div>
      </section>

      <Accordion
        multiple
        value={openGroups}
        onValueChange={(value) => setOpenGroups(value as string[])}
        className="w-full -space-y-1"
      >
        <AccordionItem value="customer" className="overflow-hidden rounded-t-lg border bg-card">
          <AccordionTrigger className="px-5 py-3 text-sm hover:no-underline!">
            {t("Customer feedback")}
          </AccordionTrigger>
          <AccordionContent className="px-5 pb-5 pt-1">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label={t("Feedback status")}
                value={draft.status}
                onChange={(status) => patchDraft({ status })}
                options={optionLists.feedbackStatus}
              />
              <SelectField
                label={t("Competition")}
                value={draft.competition}
                onChange={(competition) => patchDraft({ competition })}
                options={optionLists.competition}
              />
              <Field className="sm:col-span-2">
                <FieldLabel>{t("Customer quote")}</FieldLabel>
                <Textarea
                  value={draft.customerFeedback}
                  onChange={(event) => patchDraft({ customerFeedback: event.target.value })}
                  placeholder={t("Customer quote")}
                  rows={3}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="quotation-feedback-time">{t("Feedback time")}</FieldLabel>
                <DatePicker
                  id="quotation-feedback-time"
                  value={draft.feedbackTime}
                  onChange={(value) => patchDraft({ feedbackTime: value ?? "" })}
                  placeholder={t("Select a date")}
                />
              </Field>
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="internal" className="overflow-hidden border-t border-x bg-card">
          <AccordionTrigger className="px-5 py-3 text-sm hover:no-underline!">
            {t("Internal evaluation")}
          </AccordionTrigger>
          <AccordionContent className="space-y-5 px-5 pb-5 pt-1">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {evaluationFlags.map((flag) => (
                <label
                  key={flag.key}
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm"
                >
                  <Checkbox
                    checked={draft.evaluation[flag.key]}
                    onCheckedChange={(checked) =>
                      patchEvaluation({ [flag.key]: checked === true })
                    }
                    aria-label={flag.label}
                  />
                  <span>{flag.label}</span>
                </label>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>{t("Gross margin")}</FieldLabel>
                <InputNumber
                  value={draft.evaluation.grossMargin ?? 0}
                  onValueChange={(grossMargin) => patchEvaluation({ grossMargin })}
                  mode="percent"
                  precision={2}
                  step={0.01}
                  min={0}
                  max={1}
                />
                <p className="mt-1 text-xs text-muted-foreground">{t("Calculated from quotation")}</p>
              </Field>
              <Field>
                <FieldLabel>{t("Preliminary reason")}</FieldLabel>
                <Textarea
                  value={draft.evaluation.preliminaryReason}
                  onChange={(event) => patchEvaluation({ preliminaryReason: event.target.value })}
                  rows={2}
                />
              </Field>
              <Field>
                <FieldLabel>{t("Business analysis")}</FieldLabel>
                <Textarea
                  value={draft.evaluation.businessAnalysis}
                  onChange={(event) => patchEvaluation({ businessAnalysis: event.target.value })}
                  rows={2}
                />
              </Field>
              <Field>
                <FieldLabel>{t("Supervisor opinion")}</FieldLabel>
                <Textarea
                  value={draft.evaluation.supervisorOpinion}
                  onChange={(event) => patchEvaluation({ supervisorOpinion: event.target.value })}
                  rows={2}
                />
              </Field>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("Quotation lines")}
              </div>
              {draft.lines.length === 0 ? (
                <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">
                  {t("Not specified")}
                </p>
              ) : (
                draft.lines.map((line, index) => (
                  <div key={line.key || index} className="space-y-3 rounded-lg border bg-muted/20 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        {t("Product")} {index + 1}
                      </span>
                      {line.targetPrice !== null ? (
                        <span className="text-sm font-medium tabular-nums">
                          {t("Target price")}: {formatCurrency(line.targetPrice)}
                        </span>
                      ) : null}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <Field className="sm:col-span-2 lg:col-span-3">
                        <FieldLabel>{t("Product")}</FieldLabel>
                        <Input
                          className="h-8"
                          value={line.productName}
                          onChange={(event) => patchLine(line.key, { productName: event.target.value })}
                        />
                      </Field>
                      <SelectField
                        label={t("Price feedback")}
                        value={line.priceFeedback}
                        onChange={(priceFeedback) => patchLine(line.key, { priceFeedback })}
                        options={optionLists.priceFeedback}
                      />
                      <SelectField
                        label={t("Product feedback")}
                        value={line.productFeedback}
                        onChange={(productFeedback) => patchLine(line.key, { productFeedback })}
                        options={optionLists.productFeedback}
                      />
                      <SelectField
                        label={t("MOQ feedback")}
                        value={line.moqFeedback}
                        onChange={(moqFeedback) => patchLine(line.key, { moqFeedback })}
                        options={optionLists.moqFeedback}
                      />
                      <SelectField
                        label={t("Delivery feedback")}
                        value={line.deliveryFeedback}
                        onChange={(deliveryFeedback) => patchLine(line.key, { deliveryFeedback })}
                        options={optionLists.deliveryFeedback}
                      />
                      <SelectField
                        label={t("Packaging feedback")}
                        value={line.packagingFeedback}
                        onChange={(packagingFeedback) => patchLine(line.key, { packagingFeedback })}
                        options={optionLists.packagingFeedback}
                      />
                      <Field>
                        <FieldLabel>{t("Target price")}</FieldLabel>
                        <InputNumber
                          value={line.targetPrice ?? 0}
                          onValueChange={(targetPrice) => patchLine(line.key, { targetPrice })}
                          precision={2}
                          step={0.01}
                          min={0}
                          thousands
                        />
                      </Field>
                      <Field>
                        <FieldLabel>{t("Target quantity")}</FieldLabel>
                        <InputNumber
                          value={line.targetQuantity ?? 0}
                          onValueChange={(targetQuantity) => patchLine(line.key, { targetQuantity })}
                          precision={0}
                          step={1}
                          min={0}
                          thousands
                        />
                      </Field>
                      <SelectField
                        label={t("Line result")}
                        value={line.finalResult}
                        onChange={(finalResult) => patchLine(line.key, { finalResult })}
                        options={optionLists.finalResult}
                      />
                      <Field>
                        <FieldLabel>{t("Final quantity")}</FieldLabel>
                        <InputNumber
                          value={line.finalQuantity ?? 0}
                          onValueChange={(finalQuantity) => patchLine(line.key, { finalQuantity })}
                          precision={0}
                          step={1}
                          min={0}
                          thousands
                        />
                      </Field>
                      <Field>
                        <FieldLabel>{t("Final price")}</FieldLabel>
                        <InputNumber
                          value={line.finalPrice ?? 0}
                          onValueChange={(finalPrice) => patchLine(line.key, { finalPrice })}
                          precision={2}
                          step={0.01}
                          min={0}
                          thousands
                        />
                      </Field>
                      <SelectField
                        label={t("Loss reason")}
                        value={line.lossReason}
                        onChange={(lossReason) => patchLine(line.key, { lossReason })}
                        options={optionLists.lossReason}
                      />
                      <Field>
                        <FieldLabel>{t("Competitor")}</FieldLabel>
                        <Input
                          className="h-8"
                          value={line.competitor}
                          onChange={(event) => patchLine(line.key, { competitor: event.target.value })}
                        />
                      </Field>
                      <Field className="sm:col-span-2 lg:col-span-3">
                        <FieldLabel>{t("Modification requirement")}</FieldLabel>
                        <Textarea
                          value={line.modificationRequirement}
                          onChange={(event) =>
                            patchLine(line.key, { modificationRequirement: event.target.value })
                          }
                          rows={2}
                        />
                      </Field>
                      <Field className="sm:col-span-2 lg:col-span-3">
                        <FieldLabel>{t("Note")}</FieldLabel>
                        <Textarea
                          value={line.note}
                          onChange={(event) => patchLine(line.key, { note: event.target.value })}
                          rows={2}
                        />
                      </Field>
                    </div>
                  </div>
                ))
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="followup" className="overflow-hidden rounded-b-lg border-x border-b bg-card">
          <AccordionTrigger className="px-5 py-3 text-sm hover:no-underline!">
            {t("Follow-up actions")}
          </AccordionTrigger>
          <AccordionContent className="px-5 pb-5 pt-1">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label={t("Quotation result")}
                value={draft.result}
                onChange={(result) => patchDraft({ result })}
                options={optionLists.result}
              />
              <Field>
                <FieldLabel htmlFor="quotation-follow-up-date">{t("Next follow-up date")}</FieldLabel>
                <DatePicker
                  id="quotation-follow-up-date"
                  value={draft.nextFollowUpAt}
                  onChange={(value) => patchDraft({ nextFollowUpAt: value ?? "" })}
                  placeholder={t("Select a date")}
                />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel>{t("Next action")}</FieldLabel>
                <Textarea
                  value={draft.nextAction}
                  onChange={(event) => patchDraft({ nextAction: event.target.value })}
                  rows={2}
                />
              </Field>
              <Field>
                <FieldLabel>{t("Owner")}</FieldLabel>
                <PeopleField
                  users={snap?.users ?? []}
                  value={draft.ownerId || null}
                  editable
                  mode="select"
                  label={t("Owner")}
                  onChange={(value) => patchDraft({ ownerId: typeof value === "string" ? value : "" })}
                />
              </Field>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-sm font-semibold">{t("Feedback history")}</h3>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t("No feedback yet")}</p>
        ) : (
          <ol className="mt-3 space-y-3">
            {history.map((record, index) => {
              const targetPrice = targetPriceOf(record);
              return (
                <li key={record.id} className="rounded-lg border bg-muted/20 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium">
                      {t("Feedback round")} {record.round ?? history.length - index}
                    </span>
                    <span>{labelOf("feedbackStatus", record.status)}</span>
                    <span>{labelOf("result", record.result)}</span>
                    {record.approvalStatus ? (
                      <span className="text-muted-foreground">
                        {labelOf("approvalStatus", record.approvalStatus as ApprovalStatus)}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {t("Submitted at")}:{" "}
                      {formatDate(
                        record.submittedAt ?? record.createdAt ?? record.feedbackTime,
                        zh ? "ch" : "en",
                        "short",
                      )}
                    </span>
                    <span>
                      {t("Target price")}: {targetPrice === null ? "—" : formatCurrency(targetPrice)}
                    </span>
                    <span>
                      {t("Next step")}: {nextStepOf(record) || "—"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="flex flex-wrap justify-end gap-2">
        {canGenerateOrder ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void generateOrder()}
            disabled={ordering || !draft.id || submitting}
            title={!draft.id ? t("Submit feedback first") : undefined}
          >
            {ordering ? <Loader2 className="size-4 animate-spin" /> : <ShoppingCart className="size-4" />}
            {t("Generate sales order")}
          </Button>
        ) : null}
        <ButtonSaveDemo
          type="button"
          onClick={() => void submit(true)}
          disabled={ordering}
          loading={submitting}
        >
          {t("Save draft")}
        </ButtonSaveDemo>
        <ButtonSaveDemo type="submit" disabled={ordering} loading={submitting}>
          {t("Submit feedback")}
        </ButtonSaveDemo>
      </div>
    </form>
  );
}

export default QuotationFeedbackItemForm;
