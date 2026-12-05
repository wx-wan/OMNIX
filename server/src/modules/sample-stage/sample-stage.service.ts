import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import {
  CreateDesignConfirmationDto,
  CreateDesignOrderDto,
  CreateSampleOrderDto,
  CreateSampleRequestDto,
  UpdateDesignConfirmationDto,
  UpdateDesignOrderDto,
  UpdateSampleOrderDto,
  UpdateSampleRequestDto,
} from "./sample-stage.dto";

type StageFilters = {
  projectId?: string;
  sourceTaskId?: string;
  projectProductId?: string;
};

type ProjectProductRef = {
  id: string;
  projectId: string;
  productId: string | null;
  customerProductName: string | null;
  product: { id: string; name: string | null; categoryId: string | null } | null;
};

const PROJECT_PRODUCT_SELECT = {
  id: true,
  projectId: true,
  productId: true,
  customerProductName: true,
  customerProductNo: true,
  demandImage: true,
  specVersionId: true,
  product: { select: { id: true, name: true, productNo: true, categoryId: true, processes: true } },
} as const;

const toIso = (value: Date | null | undefined) => value?.toISOString() ?? null;
const json = (value: unknown): Prisma.InputJsonValue | Prisma.JsonNullValueInput =>
  value == null ? Prisma.JsonNull : (value as Prisma.InputJsonValue);
const toDetails = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** 完成周期（天）：实际完成时间 − 交稿日期，负数表示提前完成。 */
const cycleDays = (dueDate: Date | null, actualCompletedAt: Date | null) => {
  if (!dueDate || !actualCompletedAt) return null;
  const diff = actualCompletedAt.getTime() - dueDate.getTime();
  return Math.round(diff / 86400000);
};

/** 上传附件：统一为 {name, url, uploadedAt?} 列表；uploadedAt 为上传时间。 */
const toUploadItems = (value: unknown): { name: string; url: string; uploadedAt?: string }[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const url = typeof record.url === "string" ? record.url : "";
      const name =
        typeof record.name === "string" && record.name
          ? record.name
          : url.split("/").pop() || "file";
      const uploadedAt = typeof record.uploadedAt === "string" ? record.uploadedAt : undefined;
      return uploadedAt ? { name, url, uploadedAt } : { name, url };
    })
    .filter((item): item is { name: string; url: string; uploadedAt?: string } => item !== null);
};

@Injectable()
export class SampleStageService {
  constructor(private readonly prisma: PrismaService) {}

  // —— 样品登记（业务） ——
  async listSampleRequests(filters: StageFilters) {
    const rows = await this.prisma.sampleRequest.findMany({
      where: {
        deletedAt: null,
        ...(filters.projectId ? { projectId: filters.projectId } : {}),
        ...(filters.sourceTaskId ? { sourceTaskId: filters.sourceTaskId } : {}),
        ...(filters.projectProductId ? { projectProductId: filters.projectProductId } : {}),
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => this.sampleRequestDto(row));
  }

  async getSampleRequest(id: string) {
    const row = await this.prisma.sampleRequest.findFirst({
      where: { id, deletedAt: null },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    if (!row) throw new NotFoundException(`Sample request ${id} not found`);
    return this.sampleRequestDto(row);
  }

  async createSampleRequest(dto: CreateSampleRequestDto, actorId?: string) {
    const product = await this.ensureProjectProduct(dto.projectProductId);
    const row = await this.prisma.sampleRequest.create({
      data: {
        number: await this.nextNumber("SR", this.prisma.sampleRequest),
        projectId: dto.projectId || product.projectId,
        projectProductId: dto.projectProductId,
        sourceTaskId: dto.sourceTaskId ?? null,
        source: dto.source ?? "internal",
        sampleType: dto.sampleType ?? null,
        quantity: dto.quantity ?? null,
        requiredCompletion: dto.requiredCompletion ? new Date(dto.requiredCompletion) : null,
        details: json(dto.details),
        status: dto.status ?? "draft",
        createdBy: actorId ?? null,
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    return this.sampleRequestDto(row);
  }

  async updateSampleRequest(id: string, dto: UpdateSampleRequestDto) {
    await this.ensureSampleRequest(id);
    const product = dto.projectProductId
      ? await this.ensureProjectProduct(dto.projectProductId)
      : null;
    const data: Prisma.SampleRequestUncheckedUpdateInput = {
      ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
      ...(product ? { projectProductId: product.id, projectId: dto.projectId || product.projectId } : {}),
      ...(dto.sourceTaskId !== undefined ? { sourceTaskId: dto.sourceTaskId } : {}),
      ...(dto.source !== undefined ? { source: dto.source } : {}),
      ...(dto.sampleType !== undefined ? { sampleType: dto.sampleType } : {}),
      ...(dto.quantity !== undefined ? { quantity: dto.quantity } : {}),
      ...(dto.requiredCompletion !== undefined
        ? { requiredCompletion: dto.requiredCompletion ? new Date(dto.requiredCompletion) : null }
        : {}),
      ...(dto.details !== undefined ? { details: json(dto.details) } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
    };
    const row = await this.prisma.sampleRequest.update({
      where: { id },
      data,
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    return this.sampleRequestDto(row);
  }

  // —— 设计任务（设计 / 3D / 模种） ——
  async listDesignOrders(filters: StageFilters) {
    const rows = await this.prisma.designOrder.findMany({
      where: {
        deletedAt: null,
        ...(filters.projectId ? { projectId: filters.projectId } : {}),
        ...(filters.sourceTaskId ? { sourceTaskId: filters.sourceTaskId } : {}),
        ...(filters.projectProductId ? { projectProductId: filters.projectProductId } : {}),
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
      orderBy: { createdAt: "desc" },
    });
    const feeStates = await Promise.all(rows.map((row) => this.sampleFeeState(row.projectId)));
    return rows.map((row, index) => this.designOrderDto(row, feeStates[index]));
  }

  async getDesignOrder(id: string) {
    const row = await this.prisma.designOrder.findFirst({
      where: { id, deletedAt: null },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    if (!row) throw new NotFoundException(`Design order ${id} not found`);
    return this.designOrderDto(row, await this.sampleFeeState(row.projectId));
  }

  async createDesignOrder(dto: CreateDesignOrderDto, actorId?: string) {
    const product = await this.ensureProjectProduct(dto.projectProductId);
    const workType = dto.workType ?? "design";
    const row = await this.prisma.designOrder.create({
      data: {
        number: await this.nextNumber("DO", this.prisma.designOrder),
        projectId: dto.projectId || product.projectId,
        projectProductId: dto.projectProductId,
        sourceTaskId: dto.sourceTaskId ?? null,
        productId: product.productId,
        productName: dto.productName?.trim() || product.customerProductName || product.product?.name || null,
        productType: workType === "3d" ? "新品3D开发（设计）" : "新品开发（设计）",
        workType,
        developmentTarget: dto.developmentTarget ?? null,
        taskCategory: dto.taskCategory ?? null,
        deliverables: dto.deliverables ?? null,
        details: json(dto.details),
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        status: dto.status ?? "draft",
        createdBy: actorId ?? null,
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    await this.syncDevelopmentInfo(row.id);
    return this.designOrderDto(row, await this.sampleFeeState(row.projectId));
  }

  async updateDesignOrder(id: string, dto: UpdateDesignOrderDto) {
    await this.ensureDesignOrder(id);
    const product = dto.projectProductId
      ? await this.ensureProjectProduct(dto.projectProductId)
      : null;
    const data: Prisma.DesignOrderUncheckedUpdateInput = {
      ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
      ...(product
        ? {
            projectProductId: product.id,
            projectId: dto.projectId || product.projectId,
            productId: product.productId,
          }
        : {}),
      ...(dto.productName !== undefined ? { productName: dto.productName.trim() || null } : {}),
      ...(dto.sourceTaskId !== undefined ? { sourceTaskId: dto.sourceTaskId } : {}),
      ...(dto.workType !== undefined ? { workType: dto.workType } : {}),
      ...(dto.developmentTarget !== undefined ? { developmentTarget: dto.developmentTarget } : {}),
      ...(dto.taskCategory !== undefined ? { taskCategory: dto.taskCategory } : {}),
      ...(dto.deliverables !== undefined ? { deliverables: dto.deliverables } : {}),
      ...(dto.details !== undefined ? { details: json(dto.details) } : {}),
      ...(dto.dueDate !== undefined ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
    };
    const row = await this.prisma.designOrder.update({
      where: { id },
      data,
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    await this.syncDevelopmentInfo(row.id);
    return this.designOrderDto(row, await this.sampleFeeState(row.projectId));
  }

  // —— 设计确认（业务确认上一个设计单） ——
  async listDesignConfirmations(filters: StageFilters) {
    const rows = await this.prisma.designConfirmation.findMany({
      where: {
        deletedAt: null,
        ...(filters.projectId ? { projectId: filters.projectId } : {}),
        ...(filters.sourceTaskId ? { sourceTaskId: filters.sourceTaskId } : {}),
        ...(filters.projectProductId ? { projectProductId: filters.projectProductId } : {}),
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => this.designConfirmationDto(row));
  }

  async getDesignConfirmation(id: string) {
    const row = await this.prisma.designConfirmation.findFirst({
      where: { id, deletedAt: null },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    if (!row) throw new NotFoundException(`Design confirmation ${id} not found`);
    return this.designConfirmationDto(row);
  }

  async createDesignConfirmation(dto: CreateDesignConfirmationDto, actorId?: string) {
    const order = await this.resolveDesignOrder(dto);
    const derived = await this.deriveDesignConfirmation(
      dto.sourceTaskId ?? null,
      dto.designDrafts,
      null,
    );
    const row = await this.prisma.designConfirmation.create({
      data: {
        number: await this.nextNumber("DC", this.prisma.designConfirmation),
        projectId: dto.projectId || order?.projectId || null,
        projectProductId: dto.projectProductId || order?.projectProductId || null,
        sourceTaskId: dto.sourceTaskId ?? null,
        designOrderId: order?.id ?? null,
        designOrderSnapshot: order ? json(this.designOrderSnapshot(order)) : Prisma.JsonNull,
        contentConfirmed: dto.contentConfirmed ?? false,
        designFiles: dto.designFiles ? json(dto.designFiles) : Prisma.JsonNull,
        designDrafts: dto.designDrafts ? json(dto.designDrafts) : Prisma.JsonNull,
        dueDate: derived.dueDate,
        actualCompletedAt: derived.actualCompletedAt,
        cycleDays: cycleDays(derived.dueDate, derived.actualCompletedAt),
        businessConfirmResult: dto.businessConfirmResult ?? null,
        businessConfirmRemark: dto.businessConfirmRemark ?? null,
        businessConfirmedBy: dto.businessConfirmResult ? actorId ?? null : null,
        businessConfirmedAt: dto.businessConfirmResult ? new Date() : null,
        status: derived.taskStatus ?? "pending",
        delayReason: dto.delayReason ?? null,
        remark: dto.remark ?? null,
        createdBy: actorId ?? null,
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    await this.syncDesignOrderApproval(row.designOrderId, dto.businessConfirmResult ?? null);
    return this.designConfirmationDto(row);
  }

  async updateDesignConfirmation(id: string, dto: UpdateDesignConfirmationDto) {
    const existing = await this.ensureDesignConfirmation(id);
    const order =
      dto.designOrderId !== undefined
        ? await this.resolveDesignOrder({ ...dto, designOrderId: dto.designOrderId })
        : null;
    const derived = await this.deriveDesignConfirmation(
      dto.sourceTaskId !== undefined ? dto.sourceTaskId ?? null : existing.sourceTaskId,
      dto.designDrafts !== undefined ? dto.designDrafts : existing.designDrafts,
      existing.dueDate,
    );
    const data: Prisma.DesignConfirmationUncheckedUpdateInput = {
      ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
      ...(dto.projectProductId !== undefined ? { projectProductId: dto.projectProductId } : {}),
      ...(dto.sourceTaskId !== undefined ? { sourceTaskId: dto.sourceTaskId } : {}),
      ...(order
        ? {
            designOrderId: order.id,
            designOrderSnapshot: json(this.designOrderSnapshot(order)),
          }
        : {}),
      ...(dto.contentConfirmed !== undefined ? { contentConfirmed: dto.contentConfirmed } : {}),
      ...(dto.designFiles !== undefined ? { designFiles: json(dto.designFiles) } : {}),
      ...(dto.designDrafts !== undefined ? { designDrafts: json(dto.designDrafts) } : {}),
      dueDate: derived.dueDate,
      actualCompletedAt: derived.actualCompletedAt,
      ...(derived.taskStatus ? { status: derived.taskStatus } : {}),
      ...(dto.businessConfirmResult !== undefined
        ? {
            businessConfirmResult: dto.businessConfirmResult ?? null,
            businessConfirmedAt: dto.businessConfirmResult ? new Date() : existing.businessConfirmedAt,
          }
        : {}),
      ...(dto.businessConfirmRemark !== undefined
        ? { businessConfirmRemark: dto.businessConfirmRemark ?? null }
        : {}),
      ...(dto.delayReason !== undefined ? { delayReason: dto.delayReason ?? null } : {}),
      ...(dto.remark !== undefined ? { remark: dto.remark ?? null } : {}),
      cycleDays: cycleDays(derived.dueDate, derived.actualCompletedAt),
    };
    const row = await this.prisma.designConfirmation.update({
      where: { id },
      data,
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    if (dto.businessConfirmResult !== undefined) {
      await this.syncDesignOrderApproval(
        row.designOrderId,
        dto.businessConfirmResult ?? null,
      );
    }
    return this.designConfirmationDto(row);
  }

  /** 业务确认通过 → 被确认设计单置为 approved，未通过 → rejected。 */
  private async syncDesignOrderApproval(
    designOrderId: string | null,
    result: string | null,
  ) {
    if (!designOrderId) return;
    const status = result === "passed" ? "approved" : result ? "rejected" : null;
    if (!status) return;
    await this.prisma.designOrder.updateMany({
      where: { id: designOrderId, deletedAt: null },
      data: { status },
    });
    await this.syncDevelopmentInfo(designOrderId);
  }

  /** 被确认的设计单：显式指定优先，否则取同项目产品最近一张。 */
  private async resolveDesignOrder(dto: {
    designOrderId?: string;
    projectId?: string;
    projectProductId?: string;
  }) {
    if (dto.designOrderId) {
      const row = await this.prisma.designOrder.findFirst({
        where: { id: dto.designOrderId, deletedAt: null },
      });
      if (!row) throw new BadRequestException(`Design order ${dto.designOrderId} not found`);
      return row;
    }
    if (!dto.projectProductId) return null;
    return this.prisma.designOrder.findFirst({
      where: {
        projectProductId: dto.projectProductId,
        deletedAt: null,
        ...(dto.projectId ? { projectId: dto.projectId } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * 三个字段由系统派生，不接受手填：
   * 交稿日期跟随设计稿上传记录（取最近一次 uploadedAt），实际完成时间与完成状态取所属事项。
   */
  private async deriveDesignConfirmation(
    sourceTaskId: string | null,
    designDrafts: unknown,
    fallbackDueDate: Date | null,
  ) {
    const task = sourceTaskId
      ? await this.prisma.task.findUnique({
          where: { id: sourceTaskId },
          select: { status: true, completedAt: true },
        })
      : null;
    const drafts = toUploadItems(designDrafts);
    const uploadTimes = drafts
      .map((item) => (item.uploadedAt ? Date.parse(item.uploadedAt) : Number.NaN))
      .filter((time) => !Number.isNaN(time));
    const latestUpload = uploadTimes.length ? new Date(Math.max(...uploadTimes)) : null;
    return {
      dueDate: latestUpload ?? (drafts.length ? fallbackDueDate ?? new Date() : null),
      actualCompletedAt: task?.completedAt ?? null,
      taskStatus: task?.status ?? null,
    };
  }

  /** 确认留痕：保存设计单关键内容快照，避免后续变更影响已确认记录。 */
  private designOrderSnapshot(order: {
    id: string;
    number: string | null;
    workType: string;
    developmentTarget: string | null;
    deliverables: string | null;
    details: unknown;
    dueDate: Date | null;
    status: string;
  }) {
    return {
      id: order.id,
      number: order.number,
      workType: order.workType,
      developmentTarget: order.developmentTarget,
      deliverables: order.deliverables,
      details: toDetails(order.details),
      dueDate: toIso(order.dueDate),
      status: order.status,
    };
  }

  private async ensureDesignConfirmation(id: string) {
    const row = await this.prisma.designConfirmation.findFirst({
      where: { id, deletedAt: null },
    });
    if (!row) throw new NotFoundException(`Design confirmation ${id} not found`);
    return row;
  }

  private designConfirmationDto(row: {
    id: string;
    number: string | null;
    projectId: string | null;
    projectProductId: string | null;
    projectProduct?: unknown;
    sourceTaskId: string | null;
    designOrderId: string | null;
    designOrderSnapshot: unknown;
    contentConfirmed: boolean;
    designFiles: unknown;
    designDrafts: unknown;
    dueDate: Date | null;
    actualCompletedAt: Date | null;
    cycleDays: number | null;
    businessConfirmResult: string | null;
    businessConfirmRemark: string | null;
    businessConfirmedBy: string | null;
    businessConfirmedAt: Date | null;
    status: string;
    delayReason: string | null;
    remark: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: row.id,
      number: row.number,
      projectId: row.projectId,
      projectProductId: row.projectProductId,
      projectProduct: this.projectProductDto(row.projectProduct),
      sourceTaskId: row.sourceTaskId,
      designOrderId: row.designOrderId,
      designOrderSnapshot: toDetails(row.designOrderSnapshot),
      contentConfirmed: row.contentConfirmed,
      designFiles: toUploadItems(row.designFiles),
      designDrafts: toUploadItems(row.designDrafts),
      dueDate: toIso(row.dueDate),
      actualCompletedAt: toIso(row.actualCompletedAt),
      cycleDays: row.cycleDays,
      businessConfirmResult: row.businessConfirmResult,
      businessConfirmRemark: row.businessConfirmRemark,
      businessConfirmedBy: row.businessConfirmedBy,
      businessConfirmedAt: toIso(row.businessConfirmedAt),
      status: row.status,
      delayReason: row.delayReason,
      remark: row.remark,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  // —— 打样 / 寄样 ——
  async listSampleOrders(filters: StageFilters & { mode?: string }) {
    const rows = await this.prisma.sampleOrder.findMany({
      where: {
        deletedAt: null,
        ...(filters.projectId ? { projectId: filters.projectId } : {}),
        ...(filters.sourceTaskId ? { sourceTaskId: filters.sourceTaskId } : {}),
        ...(filters.projectProductId ? { projectProductId: filters.projectProductId } : {}),
        ...(filters.mode ? { mode: filters.mode } : {}),
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => this.sampleOrderDto(row));
  }

  async getSampleOrder(id: string) {
    const row = await this.prisma.sampleOrder.findFirst({
      where: { id, deletedAt: null },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    if (!row) throw new NotFoundException(`Sample order ${id} not found`);
    return this.sampleOrderDto(row);
  }

  async createSampleOrder(dto: CreateSampleOrderDto, actorId?: string) {
    const product = await this.ensureProjectProduct(dto.projectProductId);
    const projectId = dto.projectId || product.projectId;
    const [request, design] = await Promise.all([
      this.prisma.sampleRequest.findFirst({
        where: { projectId, projectProductId: dto.projectProductId, deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      }),
      this.prisma.designOrder.findFirst({
        where: { projectId, projectProductId: dto.projectProductId, deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      }),
    ]);
    const mode = dto.mode ?? "sampling";
    const row = await this.prisma.sampleOrder.create({
      data: {
        number: await this.nextNumber("SO", this.prisma.sampleOrder),
        projectId,
        projectProductId: dto.projectProductId,
        sampleRequestId: request?.id ?? null,
        designOrderId: design?.id ?? null,
        sourceTaskId: dto.sourceTaskId ?? null,
        mode,
        productId: product.productId,
        sampleType: mode === "shipping" ? "confirmed_sample" : dto.sampleType ?? "new_development",
        quantity: dto.quantity ?? 1,
        requiredCompletion: dto.requiredCompletion ? new Date(dto.requiredCompletion) : null,
        orderDate: new Date(),
        trackingNo: dto.trackingNo ?? null,
        recipient: dto.recipient ?? null,
        details: json(dto.details),
        status: mode === "shipping" ? "shipped" : "pending",
        createdBy: actorId ?? null,
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    return this.sampleOrderDto(row);
  }

  async updateSampleOrder(id: string, dto: UpdateSampleOrderDto) {
    await this.ensureSampleOrder(id);
    const product = dto.projectProductId
      ? await this.ensureProjectProduct(dto.projectProductId)
      : null;
    const data: Prisma.SampleOrderUncheckedUpdateInput = {
      ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
      ...(product ? { projectProductId: product.id, productId: product.productId } : {}),
      ...(dto.sourceTaskId !== undefined ? { sourceTaskId: dto.sourceTaskId } : {}),
      ...(dto.mode !== undefined ? { mode: dto.mode } : {}),
      ...(dto.sampleType !== undefined ? { sampleType: dto.sampleType } : {}),
      ...(dto.quantity !== undefined ? { quantity: dto.quantity } : {}),
      ...(dto.requiredCompletion !== undefined
        ? { requiredCompletion: dto.requiredCompletion ? new Date(dto.requiredCompletion) : null }
        : {}),
      ...(dto.trackingNo !== undefined ? { trackingNo: dto.trackingNo } : {}),
      ...(dto.recipient !== undefined ? { recipient: dto.recipient } : {}),
      ...(dto.details !== undefined ? { details: json(dto.details) } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
    };
    const row = await this.prisma.sampleOrder.update({
      where: { id },
      data,
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    return this.sampleOrderDto(row);
  }

  private async ensureProjectProduct(id: string): Promise<ProjectProductRef> {
    const row = await this.prisma.projectProduct.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        projectId: true,
        productId: true,
        customerProductName: true,
        product: { select: { id: true, name: true, categoryId: true } },
      },
    });
    if (!row) throw new BadRequestException(`Project product ${id} not found`);
    return row;
  }

  private async ensureSampleRequest(id: string) {
    const row = await this.prisma.sampleRequest.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!row) throw new NotFoundException(`Sample request ${id} not found`);
  }

  private async ensureDesignOrder(id: string) {
    const row = await this.prisma.designOrder.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!row) throw new NotFoundException(`Design order ${id} not found`);
  }

  private async ensureSampleOrder(id: string) {
    const row = await this.prisma.sampleOrder.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!row) throw new NotFoundException(`Sample order ${id} not found`);
  }

  private async nextNumber(
    prefix: string,
    delegate: { findFirst: (args: unknown) => Promise<{ number: string | null } | null> },
  ) {
    const stamp = new Date();
    const head = `${prefix}${String(stamp.getFullYear()).slice(-2)}${String(stamp.getMonth() + 1).padStart(2, "0")}${String(stamp.getDate()).padStart(2, "0")}`;
    const last = await delegate.findFirst({
      where: { number: { startsWith: head } },
      orderBy: { number: "desc" },
      select: { number: true },
    });
    const seq = last?.number ? Number(last.number.slice(head.length)) + 1 : 1;
    return `${head}${String(Number.isFinite(seq) ? seq : 1).padStart(4, "0")}`;
  }

  private projectProductDto(value: unknown) {
    if (!value || typeof value !== "object") return null;
    const row = value as {
      id: string;
      projectId: string;
      productId?: string | null;
      customerProductName?: string | null;
      customerProductNo?: string | null;
      demandImage?: string | null;
      specVersionId?: string | null;
      product?: { id: string; name?: string | null; productNo?: string | null; categoryId?: string | null; processes?: string[] } | null;
    };
    return {
      id: row.id,
      projectId: row.projectId,
      productId: row.productId ?? null,
      customerProductName: row.customerProductName ?? null,
      customerProductNo: row.customerProductNo ?? null,
      demandImage: row.demandImage ?? null,
      specVersionId: row.specVersionId ?? null,
      product: row.product ?? null,
    };
  }

  private sampleRequestDto(row: {
    id: string;
    number: string | null;
    projectId: string;
    projectProductId: string;
    projectProduct?: unknown;
    sourceTaskId: string | null;
    source: string;
    sampleType: string | null;
    quantity: number | null;
    requiredCompletion: Date | null;
    details: unknown;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: row.id,
      number: row.number,
      projectId: row.projectId,
      projectProductId: row.projectProductId,
      projectProduct: this.projectProductDto(row.projectProduct),
      sourceTaskId: row.sourceTaskId,
      source: row.source,
      sampleType: row.sampleType,
      quantity: row.quantity,
      requiredCompletion: toIso(row.requiredCompletion),
      details: toDetails(row.details),
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /** 设计成果沉淀：只同步到产品「开发信息」，不回写需求原值，也不写主档基础字段。 */
  private async syncDevelopmentInfo(designOrderId: string) {
    const order = await this.prisma.designOrder.findUnique({
      where: { id: designOrderId },
      select: {
        id: true,
        projectProductId: true,
        developmentTarget: true,
        details: true,
        status: true,
      },
    });
    if (!order?.projectProductId) return;
    const pp = await this.prisma.projectProduct.findUnique({
      where: { id: order.projectProductId },
      include: { specs: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!pp?.productId) return;

    const req = (pp.processRequirements ?? {}) as Record<string, unknown>;
    const details = toDetails(order.details) ?? {};
    const packagingSnapshot = (
      pp.specs[0]?.payload && typeof pp.specs[0].payload === "object"
        ? pp.specs[0].payload
        : {}
    ) as Record<string, unknown>;
    const str = (value: unknown) =>
      typeof value === "string" && value.trim() ? value.trim() : null;
    const number = (value: unknown) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    };
    const packagingSize = (
      req.packagingSize && typeof req.packagingSize === "object" ? req.packagingSize : {}
    ) as Record<string, unknown>;
    const attachments: { kind: string; name?: string; url: string }[] = [];
    const collect = (key: string, kind: string) => {
      if (!Array.isArray(details[key])) return;
      for (const item of details[key] as Record<string, unknown>[]) {
        if (item && typeof item.url === "string" && item.url) {
          attachments.push({ kind, ...(item.name ? { name: String(item.name) } : {}), url: item.url });
        }
      }
    };
    collect("threeViews", "three_views_coloring");
    collect("packagingImage", "packaging");
    collect("engravingImage", "engraving");
    collect("otherAttachments", "other");

    const payload = {
      developmentTarget: order.developmentTarget,
      colorNo: str(req.colorNo),
      weight: str(req.weight),
      sampleQuantity: number(details.sampleQuantity),
      functionalRequirement: str(req.functionalRequirement),
      acceptanceCriteria: str(req.acceptanceCriteria),
      packagingLength: number(packagingSize.length),
      packagingWidth: number(packagingSize.width),
      packagingHeight: number(packagingSize.height),
      packagingRequirement: str(packagingSnapshot.packagingNote),
      remark: str(details.remark),
      attachments: attachments.length ? (attachments as Prisma.InputJsonValue) : Prisma.JsonNull,
      sourceDesignOrderId: order.id,
      sourceProjectProductId: pp.id,
      status: order.status === "approved" ? "synced" : "draft",
    };

    await this.prisma.productDevelopmentInfo.upsert({
      where: { productId: pp.productId },
      create: { productId: pp.productId, ...payload },
      update: payload,
    });
  }

  private async sampleFeeState(projectId: string | null | undefined) {
    if (!projectId) return { sampleFeeStatus: "none", sampleFeeExpenseId: null };
    const fee = await this.prisma.expense.findFirst({
      where: { projectId, type: "sample_fee" },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true },
    });
    return {
      sampleFeeStatus: fee?.status ?? "none",
      sampleFeeExpenseId: fee?.id ?? null,
    };
  }

  private designOrderDto(
    row: {
      id: string;
      number: string | null;
      projectId: string | null;
      projectProductId: string | null;
      projectProduct?: unknown;
      sourceTaskId: string | null;
      productName: string | null;
      workType: string;
      developmentTarget: string | null;
      taskCategory: string | null;
      deliverables: string | null;
      details: unknown;
      dueDate: Date | null;
      status: string;
      createdAt: Date;
      updatedAt: Date;
    },
    feeState: { sampleFeeStatus: string; sampleFeeExpenseId: string | null } = {
      sampleFeeStatus: "none",
      sampleFeeExpenseId: null,
    },
  ) {
    return {
      id: row.id,
      number: row.number,
      projectId: row.projectId,
      projectProductId: row.projectProductId,
      projectProduct: this.projectProductDto(row.projectProduct),
      sourceTaskId: row.sourceTaskId,
      productName: row.productName,
      workType: row.workType,
      developmentTarget: row.developmentTarget,
      taskCategory: row.taskCategory,
      deliverables: row.deliverables,
      details: toDetails(row.details),
      dueDate: toIso(row.dueDate),
      status: row.status,
      sampleFeeStatus: feeState.sampleFeeStatus,
      sampleFeeExpenseId: feeState.sampleFeeExpenseId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private sampleOrderDto(row: {
    id: string;
    number: string | null;
    projectId: string | null;
    projectProductId: string | null;
    projectProduct?: unknown;
    sampleRequestId: string | null;
    designOrderId: string | null;
    sourceTaskId: string | null;
    mode: string;
    sampleType: string;
    quantity: number;
    requiredCompletion: Date | null;
    trackingNo: string | null;
    recipient: string | null;
    details: unknown;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: row.id,
      number: row.number,
      projectId: row.projectId,
      projectProductId: row.projectProductId,
      projectProduct: this.projectProductDto(row.projectProduct),
      sampleRequestId: row.sampleRequestId,
      designOrderId: row.designOrderId,
      sourceTaskId: row.sourceTaskId,
      mode: row.mode,
      sampleType: row.sampleType,
      quantity: row.quantity,
      requiredCompletion: toIso(row.requiredCompletion),
      trackingNo: row.trackingNo,
      recipient: row.recipient,
      details: toDetails(row.details),
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
