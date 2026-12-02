import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import {
  CreateDesignOrderDto,
  CreateSampleOrderDto,
  CreateSampleRequestDto,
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
    return rows.map((row) => this.designOrderDto(row));
  }

  async getDesignOrder(id: string) {
    const row = await this.prisma.designOrder.findFirst({
      where: { id, deletedAt: null },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    if (!row) throw new NotFoundException(`Design order ${id} not found`);
    return this.designOrderDto(row);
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
        productName: product.customerProductName || product.product?.name || null,
        productType: workType === "3d" ? "新品3D开发（设计）" : "新品开发（设计）",
        workType,
        taskCategory: dto.taskCategory ?? null,
        deliverables: dto.deliverables ?? null,
        details: json(dto.details),
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        status: dto.status ?? "draft",
        createdBy: actorId ?? null,
      },
      include: { projectProduct: { select: PROJECT_PRODUCT_SELECT } },
    });
    return this.designOrderDto(row);
  }

  async updateDesignOrder(id: string, dto: UpdateDesignOrderDto) {
    await this.ensureDesignOrder(id);
    const product = dto.projectProductId
      ? await this.ensureProjectProduct(dto.projectProductId)
      : null;
    const workType = dto.workType;
    const data: Prisma.DesignOrderUncheckedUpdateInput = {
      ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
      ...(product
        ? {
            projectProductId: product.id,
            projectId: dto.projectId || product.projectId,
            productId: product.productId,
            productName: product.customerProductName || product.product?.name || null,
          }
        : {}),
      ...(dto.sourceTaskId !== undefined ? { sourceTaskId: dto.sourceTaskId } : {}),
      ...(workType !== undefined
        ? {
            workType,
            productType: workType === "3d" ? "新品3D开发（设计）" : "新品开发（设计）",
          }
        : {}),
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
    return this.designOrderDto(row);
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

  private designOrderDto(row: {
    id: string;
    number: string | null;
    projectId: string | null;
    projectProductId: string | null;
    projectProduct?: unknown;
    sourceTaskId: string | null;
    workType: string;
    taskCategory: string | null;
    deliverables: string | null;
    details: unknown;
    dueDate: Date | null;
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
      workType: row.workType,
      taskCategory: row.taskCategory,
      deliverables: row.deliverables,
      details: toDetails(row.details),
      dueDate: toIso(row.dueDate),
      status: row.status,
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
