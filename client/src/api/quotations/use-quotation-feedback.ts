import useSWR, { mutate as globalMutate } from "swr";
import { getFetcher, postFetcher } from "@/api/global-fetcher";

/** 报价反馈相关枚举：前端只存/传 code，展示文案统一走 i18n。 */
export const FEEDBACK_STATUSES = ["unfed", "feedback", "pending"] as const;
export const FEEDBACK_RESULTS = [
  "pending",
  "negotiating",
  "requotation",
  "sample",
  "partial_won",
  "won",
  "lost",
  "paused",
] as const;
export const PRICE_FEEDBACKS = ["ok", "slightly_high", "high", "requote"] as const;
export const PRODUCT_FEEDBACKS = ["satisfied", "modify", "redesign", "not_consider"] as const;
export const MOQ_FEEDBACKS = ["ok", "too_high", "lower", "higher"] as const;
export const DELIVERY_FEEDBACKS = ["ok", "too_long", "earlier", "pending"] as const;
export const PACKAGING_FEEDBACKS = ["ok", "modify", "custom"] as const;
export const COMPETITIONS = ["none", "other_supplier", "comparing", "selected_other"] as const;
export const FINAL_RESULTS = ["pending", "won", "lost"] as const;
export const LOSS_REASONS = [
  "price",
  "moq",
  "delivery",
  "design",
  "quality",
  "budget",
  "cancelled",
  "competitor",
  "no_response",
  "other",
] as const;
export const APPROVAL_STATUSES = ["not_required", "pending", "approved", "rejected"] as const;

export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export type FeedbackResult = (typeof FEEDBACK_RESULTS)[number];
export type PriceFeedback = (typeof PRICE_FEEDBACKS)[number];
export type ProductFeedback = (typeof PRODUCT_FEEDBACKS)[number];
export type MoqFeedback = (typeof MOQ_FEEDBACKS)[number];
export type DeliveryFeedback = (typeof DELIVERY_FEEDBACKS)[number];
export type PackagingFeedback = (typeof PACKAGING_FEEDBACKS)[number];
export type Competition = (typeof COMPETITIONS)[number];
export type FinalResult = (typeof FINAL_RESULTS)[number];
export type LossReason = (typeof LOSS_REASONS)[number];
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export type QuotationFeedbackEvaluationInput = {
  needReprice?: boolean;
  needEngineering?: boolean;
  needResample?: boolean;
  adjustMaterial?: boolean;
  adjustProcess?: boolean;
  adjustPackage?: boolean;
  specialPrice?: boolean;
  preliminaryReason?: string | null;
  businessAnalysis?: string | null;
  supervisorOpinion?: string | null;
  /** 比例小数：0.25 = 25%。 */
  grossMargin?: number | null;
};

export type QuotationFeedbackLineInput = {
  quotationLineId: string;
  productName?: string | null;
  priceFeedback?: PriceFeedback | null;
  productFeedback?: ProductFeedback | null;
  moqFeedback?: MoqFeedback | null;
  deliveryFeedback?: DeliveryFeedback | null;
  packagingFeedback?: PackagingFeedback | null;
  targetPrice?: number | null;
  targetQuantity?: number | null;
  modificationRequirement?: string | null;
  finalResult?: FinalResult | null;
  finalQuantity?: number | null;
  finalPrice?: number | null;
  lossReason?: LossReason | null;
  competitor?: string | null;
  note?: string | null;
};

export type QuotationFeedbackInput = {
  draft?: boolean;
  sourceTaskId?: string;
  status: FeedbackStatus;
  result: FeedbackResult;
  feedbackTime?: string;
  competition?: Competition | null;
  customerFeedback?: string | null;
  nextFollowUpAt?: string;
  ownerId?: string;
  createdById?: string;
  evaluation?: QuotationFeedbackEvaluationInput;
  lines?: QuotationFeedbackLineInput[];
  /** 后续行动文本；后端反馈记录中的 followUps 与此处一一对应。 */
  followUps?: QuotationFeedbackFollowUp[];
};

export type QuotationFeedbackLineRecord = QuotationFeedbackLineInput & {
  id?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type QuotationFeedbackFollowUp = {
  id?: string;
  content?: string;
  note?: string;
  next?: string;
  ownerId?: string;
  dueAt?: string;
  status?: string;
  [key: string]: unknown;
};

export type QuotationFeedbackGeneratedRevision = {
  id?: string;
  number?: string;
  version?: number | string;
  [key: string]: unknown;
};

export type QuotationFeedbackGeneratedTask = {
  id?: string;
  title?: string;
  type?: string;
  [key: string]: unknown;
};

export type QuotationFeedbackPendingApproval = {
  id?: string;
  status?: ApprovalStatus;
  amount?: number;
  [key: string]: unknown;
};

export type QuotationSalesOrderRecord = {
  id: string;
  number?: string;
  quotationId?: string;
  feedbackId?: string;
  status?: string;
  amount?: number | null;
  createdAt?: string;
  [key: string]: unknown;
};

/** 后端在提交时可能附带的新版本/任务/审批结果，前端据此给出明确 toast。 */
export type QuotationFeedbackEffectFlags = {
  generatedRevision?: QuotationFeedbackGeneratedRevision | null;
  newRevision?: QuotationFeedbackGeneratedRevision | boolean | null;
  revision?: QuotationFeedbackGeneratedRevision | null;
  generatedTasks?: QuotationFeedbackGeneratedTask[] | null;
  createdTasks?: QuotationFeedbackGeneratedTask[] | null;
  pricingTasks?: QuotationFeedbackGeneratedTask[] | null;
  pendingApproval?: QuotationFeedbackPendingApproval | boolean | null;
  approvalRequired?: boolean;
  approvalStatus?: ApprovalStatus | null;
  salesOrder?: QuotationSalesOrderRecord | null;
  order?: QuotationSalesOrderRecord | null;
};

export type QuotationFeedbackRecord = QuotationFeedbackInput & {
  id: string;
  quotationId: string;
  round?: number;
  draft?: boolean;
  lines: QuotationFeedbackLineRecord[];
  evaluation?: QuotationFeedbackEvaluationInput | null;
  followUps?: QuotationFeedbackFollowUp[] | null;
  approvalStatus?: ApprovalStatus | null;
  createdAt?: string;
  updatedAt?: string;
  submittedAt?: string;
};

export type QuotationFeedbackResponse = QuotationFeedbackRecord & QuotationFeedbackEffectFlags;

export type QuotationFeedbackMutationResult =
  | QuotationFeedbackResponse
  | QuotationFeedbackResponse[]
  | { feedback?: QuotationFeedbackResponse; record?: QuotationFeedbackResponse }
  | null
  | undefined;

export type QuotationRevisionRecord = {
  id: string;
  quotationId?: string;
  number?: string;
  version?: number | string;
  reason?: string | null;
  createdById?: string | null;
  createdAt?: string;
  [key: string]: unknown;
};

export type QuotationOrderInput = {
  /** 基于哪一轮反馈生成；不传时由后端取最新已提交反馈。 */
  feedbackId?: string;
};

const feedbackKey = (quotationId: string) => `/api/quotations/${quotationId}/feedbacks`;
const revisionsKey = (quotationId: string) => `/api/quotations/${quotationId}/revisions`;
const ordersKey = (quotationId: string) => `/api/quotations/${quotationId}/orders`;

/** 提交后统一刷新反馈、版本与报价本身，避免不同页面缓存口径不一致。 */
export const revalidateQuotationFeedbacks = () =>
  globalMutate(
    (key) =>
      typeof key === "string" &&
      key.startsWith("/api/quotations/") &&
      (key.includes("/feedbacks") || key.includes("/revisions") || key.endsWith("/orders")),
  );

export function useQuotationFeedbacks(quotationId?: string | null) {
  const key = quotationId ? feedbackKey(quotationId) : null;
  return useSWR<QuotationFeedbackRecord[]>(key, getFetcher);
}

export function useQuotationRevisions(quotationId?: string | null) {
  const key = quotationId ? revisionsKey(quotationId) : null;
  return useSWR<QuotationRevisionRecord[]>(key, getFetcher);
}

export async function getQuotationFeedbacks(quotationId: string) {
  return (await getFetcher(feedbackKey(quotationId))) as QuotationFeedbackRecord[];
}

export async function getQuotationRevisions(quotationId: string) {
  return (await getFetcher(revisionsKey(quotationId))) as QuotationRevisionRecord[];
}

export async function createQuotationFeedback(quotationId: string, input: QuotationFeedbackInput) {
  const created = (await postFetcher(feedbackKey(quotationId), input)) as QuotationFeedbackMutationResult;
  await revalidateQuotationFeedbacks();
  return created;
}

/** POST 为幂等接口；重复点击不会生成第二张销售订单。 */
export async function createQuotationSalesOrder(quotationId: string, input: QuotationOrderInput = {}) {
  const created = (await postFetcher(ordersKey(quotationId), input)) as QuotationSalesOrderRecord;
  await revalidateQuotationFeedbacks();
  return created;
}
