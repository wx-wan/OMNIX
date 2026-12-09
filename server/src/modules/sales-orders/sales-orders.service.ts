import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateSalesOrderDto, SalesOrderLineInput } from "./dto/sales-order.dto";

type OrderPayload = Prisma.SalesOrderGetPayload<{ include: { lines: true } }>;

/** 销售订单：手工创建 + 从最新已提交反馈的赢单明细生成（幂等）。 */
@Injectable()
export class SalesOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  list(quotationId?: string) {
    return this.prisma.salesOrder.findMany({
      where: quotationId ? { quotationId } : undefined,
      include: { lines: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string) {
    const row = await this.prisma.salesOrder.findUnique({
      where: { id },
      include: { lines: true },
    });
    if (!row) throw new NotFoundException(`SalesOrder ${id} not found`);
    return this.toDto(row);
  }

  async create(dto: CreateSalesOrderDto) {
    const amount = dto.amount ?? this.sumLines(dto.lines ?? []);
    const row = await this.prisma.salesOrder.create({
      data: {
        number: dto.number ?? (await this.nextNumber()),
        quotationId: dto.quotationId,
        revisionId: dto.revisionId ?? null,
        customerId: dto.customerId ?? null,
        projectId: dto.projectId ?? null,
        status: dto.status ?? "draft",
        amount,
        orderDate: dto.orderDate ? new Date(dto.orderDate) : null,
        ownerId: dto.ownerId ?? null,
        createdById: dto.createdById ?? null,
        ...(dto.lines?.length
          ? { lines: { create: dto.lines.map((line, index) => this.lineToData(line, index)) } }
          : {}),
      },
      include: { lines: true },
    });
    await this.prisma.quotation.updateMany({
      where: { id: dto.quotationId },
      data: { salesOrderId: row.id },
    });
    return this.toDto(row);
  }

  /**
   * 从最新已提交反馈的 finalResult=won 明细生成订单。
   * 同一报价已有订单时直接返回，保证重复调用幂等。
   */
  async createFromQuotation(quotationId: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
      select: {
        id: true,
        number: true,
        customerId: true,
        projectId: true,
        ownerId: true,
        currentRevisionId: true,
        salesOrderId: true,
      },
    });
    if (!quotation) throw new NotFoundException(`Quotation ${quotationId} not found`);

    if (quotation.salesOrderId) {
      const existing = await this.prisma.salesOrder.findUnique({
        where: { id: quotation.salesOrderId },
        include: { lines: true },
      });
      if (existing) return this.toDto(existing);
    }
    const duplicate = await this.prisma.salesOrder.findFirst({
      where: { quotationId },
      include: { lines: true },
      orderBy: { createdAt: "desc" },
    });
    if (duplicate) return this.toDto(duplicate);

    const feedback = await this.prisma.quotationFeedback.findFirst({
      where: { quotationId, draft: false, submittedAt: { not: null } },
      orderBy: { round: "desc" },
      include: { lines: { orderBy: { createdAt: "asc" } } },
    });
    if (!feedback) {
      throw new BadRequestException(`Quotation ${quotation.number} 尚无已提交的报价反馈`);
    }
    const wonLines = feedback.lines.filter((line) => line.finalResult === "won");
    if (!wonLines.length) {
      throw new BadRequestException(`Quotation ${quotation.number} 最新反馈中没有赢单明细`);
    }

    const lineInputs: SalesOrderLineInput[] = wonLines.map((line) => ({
      quotationLineId: line.quotationLineId,
      productName: line.productName,
      quantity: line.finalQuantity ?? 1,
      unitPrice: Number(line.finalPrice ?? 0),
    }));
    const amount = this.sumLines(lineInputs);

    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.salesOrder.create({
        data: {
          number: await this.nextNumber(),
          quotationId,
          revisionId: feedback.revisionId ?? quotation.currentRevisionId,
          customerId: quotation.customerId,
          projectId: quotation.projectId,
          status: "draft",
          amount,
          orderDate: new Date(),
          ownerId: feedback.ownerId ?? quotation.ownerId,
          createdById: feedback.createdById,
          lines: { create: lineInputs.map((line, index) => this.lineToData(line, index)) },
        },
        include: { lines: true },
      });
      await tx.quotation.update({
        where: { id: quotationId },
        data: { salesOrderId: created.id },
      });
      return created;
    });
    return this.toDto(row);
  }

  private async nextNumber() {
    const now = new Date();
    const prefix = `SO${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const last = await this.prisma.salesOrder.findFirst({
      where: { number: { startsWith: prefix } },
      orderBy: { number: "desc" },
      select: { number: true },
    });
    const seq = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
    return `${prefix}${String(Number.isFinite(seq) ? seq : 1).padStart(4, "0")}`;
  }

  private sumLines(lines: SalesOrderLineInput[]) {
    return lines.reduce((total, line) => total + line.unitPrice * line.quantity, 0);
  }

  private lineToData(line: SalesOrderLineInput, index: number) {
    const amount = line.amount ?? line.unitPrice * line.quantity;
    return {
      quotationLineId: line.quotationLineId ?? null,
      productName: line.productName,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      amount,
      position: line.position ?? index,
    };
  }

  private toDto(row: OrderPayload) {
    return {
      id: row.id,
      number: row.number,
      quotationId: row.quotationId,
      revisionId: row.revisionId,
      customerId: row.customerId,
      projectId: row.projectId,
      status: row.status,
      amount: row.amount == null ? null : Number(row.amount),
      orderDate: row.orderDate?.toISOString() ?? null,
      ownerId: row.ownerId,
      createdById: row.createdById,
      lines: row.lines.map((line) => ({
        ...line,
        unitPrice: Number(line.unitPrice),
        amount: Number(line.amount),
        createdAt: line.createdAt.toISOString(),
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
