import { Injectable, NotFoundException } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { Prisma, type QuotationRevision } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateQuotationDto } from "./dto/create-quotation.dto";
import { UpdateQuotationDto } from "./dto/update-quotation.dto";
import { QuotationLineInput } from "./dto/quotation-line.dto";
import {
  CreateQuotationFeedbackDto,
  UpdateQuotationFeedbackDto,
  QuotationEvaluationInput,
  QuotationFeedbackLineInput,
} from "./dto/quotation-feedback.dto";

type FeedbackPayload = Prisma.QuotationFeedbackGetPayload<{
  include: { lines: true; evaluation: true; followUps: true };
}>;

/** 触发重新报价的最终结果；与 evaluation.needReprice 一起决定是否冻结新版本。 */
const REPRICE_RESULTS = new Set(["requote", "requotation", "reprice", "need_reprice"]);

type QuotationRow = {
  id: string;
  number: string;
  customerId: string | null;
  customer?: { id: string; name: string } | null;
  projectId: string | null;
  shippingAddress: string | null;
  validUntil: Date | null;
  paymentTerms: string | null;
  tradeTerms: string | null;
  deliveryDate: Date | null;
  linesJson: string | null;
  templateId: string | null;
  documentJson: string | null;
  amount: unknown;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type QuotationLineRow = {
  id: string;
  quotationId: string;
  projectProductId: string | null;
  position: number;
  componentNo: string | null;
  name: string;
  mode: string;
  material: string | null;
  color: string | null;
  hardness: string | null;
  shore: string | null;
  weight: unknown;
  process: unknown;
  unitQuantity: number;
  unitCost: unknown;
  unitPrice: unknown;
  calc: unknown;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class QuotationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.quotation.findMany({
      include: { customer: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    });
    const projectNos = await this.projectNoMap(rows.map((row) => this.projectIdOf(row as QuotationRow)));
    return rows.map((row) =>
      this.toDto(
        row as QuotationRow,
        this.projectIdOf(row as QuotationRow)
          ? projectNos.get(this.projectIdOf(row as QuotationRow) as string) ?? null
          : null,
      ),
    );
  }

  async findOne(id: string) {
    const row = await this.prisma.quotation.findUnique({
      where: { id },
      include: { customer: { select: { id: true, name: true } } },
    });
    if (!row) throw new NotFoundException(`Quotation ${id} not found`);
    const typed = row as QuotationRow;
    return this.toDto(typed, await this.projectNo(this.projectIdOf(typed)));
  }

  async create(dto: CreateQuotationDto) {
    const projectId = dto.projectId ?? (dto.calculation?.projectId as string | undefined) ?? null;
    const row = await this.prisma.quotation.create({
      data: {
        number: await this.nextNumber(),
        customerId: dto.customerId ?? null,
        projectId,
        shippingAddress: dto.shippingAddress ?? null,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
        paymentTerms: dto.paymentTerms ?? null,
        tradeTerms: dto.tradeTerms ?? null,
        deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : null,
        ...(dto.lines
          ? {
              lines: { create: dto.lines.map((line, index) => this.toLineData(line, index)) },
              ...(dto.calculation !== undefined
                ? { linesJson: JSON.stringify(dto.calculation) }
                : {}),
            }
          : { linesJson: JSON.stringify(dto.calculation ?? {}) }),
        templateId: dto.templateId ?? null,
        documentJson: dto.documentJson ? JSON.stringify(dto.documentJson) : null,
        amount: dto.amount ?? null,
        notes: dto.notes ?? null,
      },
      include: { customer: { select: { id: true, name: true } } },
    });
    return this.toDto(row as QuotationRow, await this.projectNo(projectId));
  }

  async update(id: string, dto: UpdateQuotationDto) {
    await this.ensureExists(id);
    const projectId =
      dto.projectId !== undefined
        ? dto.projectId
        : dto.calculation
          ? ((dto.calculation.projectId as string | undefined) ?? null)
          : undefined;
    const row = await this.prisma.quotation.update({
      where: { id },
      data: {
        ...(dto.customerId !== undefined ? { customerId: dto.customerId } : {}),
        ...(projectId !== undefined ? { projectId } : {}),
        ...(dto.shippingAddress !== undefined ? { shippingAddress: dto.shippingAddress } : {}),
        ...(dto.validUntil !== undefined
          ? { validUntil: dto.validUntil ? new Date(dto.validUntil) : null }
          : {}),
        ...(dto.paymentTerms !== undefined ? { paymentTerms: dto.paymentTerms } : {}),
        ...(dto.tradeTerms !== undefined ? { tradeTerms: dto.tradeTerms } : {}),
        ...(dto.deliveryDate !== undefined
          ? { deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : null }
          : {}),
        ...(dto.lines !== undefined
          ? {
              lines: { deleteMany: {}, create: dto.lines.map((line, index) => this.toLineData(line, index)) },
              ...(dto.calculation !== undefined
                ? { linesJson: JSON.stringify(dto.calculation) }
                : {}),
            }
          : dto.calculation !== undefined
            ? { linesJson: JSON.stringify(dto.calculation) }
            : {}),
        ...(dto.templateId !== undefined ? { templateId: dto.templateId } : {}),
        ...(dto.documentJson !== undefined
          ? { documentJson: dto.documentJson ? JSON.stringify(dto.documentJson) : null }
          : {}),
        ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
      include: { customer: { select: { id: true, name: true } } },
    });
    return this.toDto(row as QuotationRow, await this.projectNo(this.projectIdOf(row as QuotationRow)));
  }

  async remove(id: string) {
    await this.ensureExists(id);
    await this.prisma.quotation.delete({ where: { id } });
  }

  async listLines(quotationId: string) {
    await this.ensureExists(quotationId);
    const rows = await this.prisma.quotationLine.findMany({
      where: { quotationId },
      orderBy: { position: "asc" },
    });
    return rows.map((row) => this.toLineDto(row as QuotationLineRow));
  }

  async replaceLines(quotationId: string, lines: QuotationLineInput[]) {
    await this.ensureExists(quotationId);
    await this.prisma.quotationLine.deleteMany({ where: { quotationId } });
    if (lines.length) {
      await this.prisma.quotationLine.createMany({
        data: lines.map((line, index) => ({
          quotationId,
          ...this.toLineData(line, index),
        })),
      });
    }
    return this.listLines(quotationId);
  }

  private toLineData(line: QuotationLineInput, index: number) {
    return {
      projectProductId: line.projectProductId ?? null,
      position: line.position ?? index,
      componentNo: line.componentNo ?? null,
      name: line.name,
      mode: line.mode ?? "vinyl",
      material: line.material ?? null,
      color: line.color ?? null,
      hardness: line.hardness ?? null,
      shore: line.shore ?? null,
      weight: line.weight ?? null,
      process: (line.process as unknown as Prisma.InputJsonValue) ?? undefined,
      unitQuantity: line.unitQuantity ?? 1,
      unitCost: line.unitCost ?? null,
      unitPrice: line.unitPrice ?? null,
      calc: (line.calc as unknown as Prisma.InputJsonValue) ?? undefined,
      note: line.note ?? null,
    };
  }

  private toLineDto(line: QuotationLineRow) {
    return {
      id: line.id,
      quotationId: line.quotationId,
      projectProductId: line.projectProductId,
      position: line.position,
      componentNo: line.componentNo,
      name: line.name,
      mode: line.mode,
      material: line.material,
      color: line.color,
      hardness: line.hardness,
      shore: line.shore,
      weight: line.weight == null ? null : Number(line.weight),
      process: line.process,
      unitQuantity: line.unitQuantity,
      unitCost: line.unitCost == null ? null : Number(line.unitCost),
      unitPrice: line.unitPrice == null ? null : Number(line.unitPrice),
      calc: line.calc,
      note: line.note,
      createdAt: line.createdAt.toISOString(),
      updatedAt: line.updatedAt.toISOString(),
    };
  }

  private async ensureExists(id: string) {
    const row = await this.prisma.quotation.findUnique({ where: { id }, select: { id: true } });
    if (!row) throw new NotFoundException(`Quotation ${id} not found`);
  }

  private async nextNumber() {
    const now = new Date();
    const prefix = `Q${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const last = await this.prisma.quotation.findFirst({
      where: { number: { startsWith: prefix } },
      orderBy: { number: "desc" },
      select: { number: true },
    });
    const seq = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
    return `${prefix}${String(Number.isFinite(seq) ? seq : 1).padStart(4, "0")}`;
  }

  private async projectNoMap(projectIds: (string | null | undefined)[]) {
    const ids = [...new Set(projectIds.filter((id): id is string => !!id))];
    if (!ids.length) return new Map<string, string>();
    const rows = await this.prisma.project.findMany({
      where: { id: { in: ids } },
      select: { id: true, no: true },
    });
    return new Map(rows.map((row) => [row.id, row.no]));
  }

  private async projectNo(projectId: string | null | undefined) {
    if (!projectId) return null;
    const row = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { no: true },
    });
    return row?.no || null;
  }

  private projectIdOf(row: QuotationRow): string | null {
    if (row.projectId) return row.projectId;
    const calculation = this.parseJson(row.linesJson);
    return (calculation?.projectId as string | undefined) ?? null;
  }

  private toDto(row: QuotationRow, projectNo: string | null = null) {
    return {
      id: row.id,
      number: row.number,
      customerId: row.customerId,
      customerName: row.customer?.name ?? null,
      projectId: this.projectIdOf(row),
      projectNo,
      shippingAddress: row.shippingAddress,
      validUntil: row.validUntil?.toISOString() ?? null,
      paymentTerms: row.paymentTerms,
      tradeTerms: row.tradeTerms,
      deliveryDate: row.deliveryDate?.toISOString() ?? null,
      calculation: this.parseJson(row.linesJson),
      templateId: row.templateId,
      documentJson: this.parseJson(row.documentJson),
      amount: row.amount == null ? null : Number(row.amount),
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private parseJson(value: string | null): Record<string, unknown> | null {
    if (!value) return null;
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  // —— 报价反馈闭环：反馈 / 版本快照 / 自动提醒 ——

  async listFeedbacks(quotationId: string) {
    await this.ensureExists(quotationId);
    const rows = await this.prisma.quotationFeedback.findMany({
      where: { quotationId },
      include: { lines: true, evaluation: true, followUps: true },
      orderBy: { round: "desc" },
    });
    return rows.map((row) => this.toFeedbackDto(row));
  }

  async listRevisions(quotationId: string) {
    await this.ensureExists(quotationId);
    const rows = await this.prisma.quotationRevision.findMany({
      where: { quotationId },
      orderBy: { versionNo: "desc" },
    });
    return rows.map((row) => ({
      ...row,
      amount: this.numOrNull(row.amount),
      createdAt: row.createdAt.toISOString(),
    }));
  }

  /**
   * 新建一轮反馈。draft 缺省 true：草稿不写回报价主表；
   * 提交时写回 feedbackStatus/result/nextFollowUpAt，并在需要重报价时冻结不可变版本快照。
   */
  async createFeedback(quotationId: string, dto: CreateQuotationFeedbackDto) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
      include: { lines: { orderBy: { position: "asc" } } },
    });
    if (!quotation) throw new NotFoundException(`Quotation ${quotationId} not found`);

    const draft = dto.draft ?? true;
    const submitted = !draft;
    const lastFeedback = await this.prisma.quotationFeedback.findFirst({
      where: { quotationId },
      orderBy: { round: "desc" },
      select: { round: true },
    });
    const round = (lastFeedback?.round ?? 0) + 1;
    const lines = dto.lines ?? [];
    const needsRevision =
      submitted &&
      (dto.result === "requotation" ||
        dto.evaluation?.needReprice === true ||
        lines.some((line) => REPRICE_RESULTS.has(line.finalResult ?? "")));

    const feedback = await this.prisma.$transaction(async (tx) => {
      const created = await tx.quotationFeedback.create({
        data: {
          quotationId,
          revisionId: quotation.currentRevisionId,
          sourceTaskId: dto.sourceTaskId ?? null,
          round,
          status: dto.status,
          result: dto.result,
          draft,
          feedbackTime: dto.feedbackTime ? new Date(dto.feedbackTime) : null,
          submittedAt: submitted ? new Date() : null,
          competition: dto.competition ?? null,
          customerFeedback: dto.customerFeedback ?? null,
          nextFollowUpAt: dto.nextFollowUpAt ? new Date(dto.nextFollowUpAt) : null,
          ownerId: dto.ownerId ?? quotation.ownerId ?? null,
          createdById: dto.createdById ?? null,
          lines: { create: lines.map((line) => this.feedbackLineToData(line)) },
          ...(dto.evaluation
            ? {
                evaluation: {
                  create: this.evaluationToData(
                    dto.evaluation,
                    this.resolveApprovalStatus(dto.evaluation, dto.result, submitted),
                  ),
                },
              }
            : {}),
        },
        include: { lines: true, evaluation: true, followUps: true },
      });

      let revision: QuotationRevision | null = null;
      if (needsRevision) {
        const lastRevision = await tx.quotationRevision.findFirst({
          where: { quotationId },
          orderBy: { versionNo: "desc" },
          select: { id: true, versionNo: true },
        });
        revision = await tx.quotationRevision.create({
          data: {
            quotationId,
            versionNo: (lastRevision?.versionNo ?? 0) + 1,
            parentRevisionId: lastRevision?.id ?? null,
            reason: dto.customerFeedback ?? dto.result,
            linesSnapshot: this.asJson(quotation.lines),
            calculationSnapshot: this.asJson(this.parseJson(quotation.linesJson)),
            documentJson: quotation.documentJson,
            amount: quotation.amount,
            createdById: dto.createdById ?? null,
          },
        });
        // 回溯写入版本关联；旧版本一旦生成即不再修改其快照内容。
        await tx.quotationFeedback.update({
          where: { id: created.id },
          data: { revisionId: revision.id },
        });
      }

      if (submitted) {
        await tx.quotation.update({
          where: { id: quotationId },
          data: {
            feedbackStatus: dto.status,
            result: dto.result,
            ...(dto.nextFollowUpAt !== undefined
              ? { nextFollowUpAt: dto.nextFollowUpAt ? new Date(dto.nextFollowUpAt) : null }
              : {}),
            ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
            ...(revision ? { currentRevisionId: revision.id } : {}),
          },
        });
      }

      // 重新核价问题：仅提交且价格反馈偏高/需重报且目标价非空时创建，按报价+版本去重。
      const repriceLines = submitted
        ? lines.filter(
            (line) =>
              (line.priceFeedback === "high" || line.priceFeedback === "requote") &&
              line.targetPrice != null,
          )
        : [];
      if (repriceLines.length) {
        const currentRevision =
          revision ??
          (quotation.currentRevisionId
            ? await tx.quotationRevision.findUnique({
                where: { id: quotation.currentRevisionId },
              })
            : null);
        const versionNo = currentRevision?.versionNo ?? 1;
        const title = `${quotation.number} 重新核价 V${versionNo}`;
        const existing = await tx.issue.findFirst({
          where: {
            action: "reprice",
            sprintId: "quotation",
            projectId: quotation.projectId ?? "",
            title,
            status: { notIn: ["done", "closed", "cancelled"] },
          },
          select: { id: true },
        });
        if (!existing) {
          const lastIssue = await tx.issue.aggregate({ _max: { number: true } });
          await tx.issue.create({
            data: {
              number: (lastIssue._max.number ?? 500) + 1,
              title,
              description: `报价 ${quotation.number} 收到 ${repriceLines.length} 条偏高/需重报的价格反馈，请重新核价。`,
              status: "backlog",
              priority: "medium",
              severity: "minor",
              type: "output",
              action: "reprice",
              sprintId: "quotation",
              projectId: quotation.projectId ?? "",
              assigneeId: dto.ownerId ?? quotation.ownerId ?? null,
              reporterId: dto.createdById ?? null,
            },
          });
        }
      }

      const saved = await tx.quotationFeedback.findUnique({
        where: { id: created.id },
        include: { lines: true, evaluation: true, followUps: true },
      });
      return saved ?? created;
    });

    return this.toFeedbackDto(feedback);
  }

  /** 草稿更新：只改反馈自身，不动轮次/报价主表/版本快照。 */
  async updateFeedback(quotationId: string, feedbackId: string, dto: UpdateQuotationFeedbackDto) {
    const feedback = await this.prisma.quotationFeedback.findFirst({
      where: { id: feedbackId, quotationId },
      select: { id: true, result: true },
    });
    if (!feedback) throw new NotFoundException(`Quotation feedback ${feedbackId} not found`);

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.lines !== undefined) {
        await tx.quotationFeedbackLine.deleteMany({ where: { feedbackId } });
        if (dto.lines.length) {
          await tx.quotationFeedbackLine.createMany({
            data: dto.lines.map((line) => ({ feedbackId, ...this.feedbackLineToData(line) })),
          });
        }
      }
      if (dto.evaluation !== undefined) {
        const approvalStatus = this.resolveApprovalStatus(
          dto.evaluation,
          dto.result ?? feedback.result,
          false,
        );
        const data = this.evaluationToData(dto.evaluation, approvalStatus);
        await tx.quotationEvaluation.upsert({
          where: { feedbackId },
          create: { feedbackId, ...data },
          update: data,
        });
      }
      return tx.quotationFeedback.update({
        where: { id: feedbackId },
        data: {
          ...(dto.draft !== undefined ? { draft: dto.draft } : {}),
          ...(dto.sourceTaskId !== undefined ? { sourceTaskId: dto.sourceTaskId } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.result !== undefined ? { result: dto.result } : {}),
          ...(dto.feedbackTime !== undefined
            ? { feedbackTime: dto.feedbackTime ? new Date(dto.feedbackTime) : null }
            : {}),
          ...(dto.competition !== undefined ? { competition: dto.competition } : {}),
          ...(dto.customerFeedback !== undefined ? { customerFeedback: dto.customerFeedback } : {}),
          ...(dto.nextFollowUpAt !== undefined
            ? { nextFollowUpAt: dto.nextFollowUpAt ? new Date(dto.nextFollowUpAt) : null }
            : {}),
          ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
        },
        include: { lines: true, evaluation: true, followUps: true },
      });
    });
    return this.toFeedbackDto(updated);
  }

  /** 每天 9 点扫描到期跟进报价并生成去重提醒问题（5 天周期由业务写入 nextFollowUpAt）。 */
  @Cron("0 9 * * *")
  async remindFollowUps() {
    const now = new Date();
    const rows = await this.prisma.quotation.findMany({
      where: {
        nextFollowUpAt: { lte: now },
        OR: [
          { feedbackStatus: { not: "feedback" } },
          { result: { in: ["pending", "negotiating", "requotation"] } },
        ],
      },
      select: {
        id: true,
        number: true,
        projectId: true,
        ownerId: true,
        nextFollowUpAt: true,
      },
    });
    let created = 0;
    for (const quotation of rows) {
      if (!quotation.nextFollowUpAt) continue;
      const projectId = quotation.projectId ?? "";
      const existing = await this.prisma.issue.findFirst({
        where: {
          action: "quotation-followup",
          sprintId: "quotation",
          projectId,
          title: { contains: quotation.number },
          status: { notIn: ["done", "closed", "cancelled"] },
        },
        select: { id: true },
      });
      if (existing) continue;
      const lastIssue = await this.prisma.issue.aggregate({ _max: { number: true } });
      await this.prisma.issue.create({
        data: {
          number: (lastIssue._max.number ?? 500) + 1,
          title: `${quotation.number} 报价跟进`,
          description: `报价 ${quotation.number} 已到约定跟进时间，请跟进客户反馈。约定跟进时间：${quotation.nextFollowUpAt.toISOString().slice(0, 10)}。`,
          status: "todo",
          priority: "medium",
          severity: "minor",
          type: "output",
          action: "quotation-followup",
          sprintId: "quotation",
          projectId,
          assigneeId: quotation.ownerId ?? null,
        },
      });
      await this.prisma.quotation.update({
        where: { id: quotation.id },
        data: { lastReminderAt: now },
      });
      created++;
    }
    return { scanned: rows.length, created };
  }

  private feedbackLineToData(line: QuotationFeedbackLineInput) {
    return {
      quotationLineId: line.quotationLineId ?? null,
      productName: line.productName,
      priceFeedback: line.priceFeedback ?? null,
      productFeedback: line.productFeedback ?? null,
      moqFeedback: line.moqFeedback ?? null,
      deliveryFeedback: line.deliveryFeedback ?? null,
      packagingFeedback: line.packagingFeedback ?? null,
      targetPrice: line.targetPrice ?? null,
      targetQuantity: line.targetQuantity ?? null,
      modificationRequirement: line.modificationRequirement ?? null,
      finalResult: line.finalResult ?? null,
      finalQuantity: line.finalQuantity ?? null,
      finalPrice: line.finalPrice ?? null,
      lossReason: line.lossReason ?? null,
      competitor: line.competitor ?? null,
      note: line.note ?? null,
    };
  }

  private evaluationToData(input: QuotationEvaluationInput, approvalStatus: string) {
    return {
      needReprice: input.needReprice ?? false,
      needEngineering: input.needEngineering ?? false,
      needResample: input.needResample ?? false,
      adjustMaterial: input.adjustMaterial ?? false,
      adjustProcess: input.adjustProcess ?? false,
      adjustPackage: input.adjustPackage ?? false,
      specialPrice: input.specialPrice ?? false,
      preliminaryReason: input.preliminaryReason ?? null,
      businessAnalysis: input.businessAnalysis ?? null,
      supervisorOpinion: input.supervisorOpinion ?? null,
      approvalStatus,
      approverId: input.approverId ?? null,
      approvedAt: input.approvedAt ? new Date(input.approvedAt) : null,
      grossMargin: input.grossMargin ?? null,
    };
  }

  /** 特殊价格或赢单毛利率低于 0.15 自动进入待审批；其余按业务字段决定。 */
  private resolveApprovalStatus(
    input: QuotationEvaluationInput,
    result: string,
    submitted: boolean,
  ) {
    const margin = input.grossMargin == null ? null : Number(input.grossMargin);
    const lowMargin =
      submitted &&
      (result === "won" || result === "partial_won") &&
      margin != null &&
      margin < 0.15;
    if (submitted && (input.specialPrice === true || lowMargin)) return "pending";
    if (input.approvedAt || input.approverId) return "approved";
    return input.approvalStatus && input.approvalStatus !== "pending"
      ? input.approvalStatus
      : "not_required";
  }

  private asJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
  }

  private numOrNull(value: unknown): number | null {
    return value == null ? null : Number(value);
  }

  private toFeedbackDto(row: FeedbackPayload) {
    return {
      id: row.id,
      quotationId: row.quotationId,
      revisionId: row.revisionId,
      sourceTaskId: row.sourceTaskId,
      round: row.round,
      status: row.status,
      result: row.result,
      draft: row.draft,
      feedbackTime: row.feedbackTime?.toISOString() ?? null,
      submittedAt: row.submittedAt?.toISOString() ?? null,
      competition: row.competition,
      customerFeedback: row.customerFeedback,
      nextFollowUpAt: row.nextFollowUpAt?.toISOString() ?? null,
      ownerId: row.ownerId,
      createdById: row.createdById,
      lines: row.lines.map((line) => ({
        ...line,
        targetPrice: this.numOrNull(line.targetPrice),
        finalPrice: this.numOrNull(line.finalPrice),
        createdAt: line.createdAt.toISOString(),
      })),
      evaluation: row.evaluation
        ? {
            ...row.evaluation,
            grossMargin: this.numOrNull(row.evaluation.grossMargin),
            approvedAt: row.evaluation.approvedAt?.toISOString() ?? null,
            createdAt: row.evaluation.createdAt.toISOString(),
            updatedAt: row.evaluation.updatedAt.toISOString(),
          }
        : null,
      followUps: row.followUps.map((followUp) => ({
        ...followUp,
        dueAt: followUp.dueAt?.toISOString() ?? null,
        completedAt: followUp.completedAt?.toISOString() ?? null,
        createdAt: followUp.createdAt.toISOString(),
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
