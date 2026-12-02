import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateExpenseDto } from "./dto/create-expense.dto";
import { UpdateExpenseDto } from "./dto/update-expense.dto";

/** 费用类型：当前仅样品费，保留字段供后续水口费/模具费等扩展。 */
export const EXPENSE_TYPE_SAMPLE_FEE = "sample_fee";

type ExpenseAttachment = {
  id?: string;
  url: string;
  thumbnailUrl?: string | null;
  filename?: string | null;
  name?: string | null;
};

type ExpenseRow = {
  id: string;
  number: string;
  type: string;
  customerId: string | null;
  customer?: { id: string; name: string } | null;
  projectId: string | null;
  sourceTaskId: string | null;
  status: string;
  paymentMethod: string | null;
  transactionNo: string | null;
  payerName: string | null;
  payerBank: string | null;
  payerAccount: string | null;
  currencyCode: string;
  fundAccount: string | null;
  remittanceAmount: Prisma.Decimal | null;
  receivedAmount: Prisma.Decimal | null;
  attachments: Prisma.JsonValue | null;
  linkType: string | null;
  linkId: string | null;
  receivedAt: Date | null;
  dueDate: Date | null;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.expense.findMany({
      include: { customer: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    });
    const projectNos = await this.projectNoMap(rows.map((row) => row.projectId));
    return rows.map((row) =>
      this.toDto(row as ExpenseRow, row.projectId ? projectNos.get(row.projectId) ?? null : null),
    );
  }

  async findOne(id: string) {
    const row = await this.prisma.expense.findUnique({
      where: { id },
      include: { customer: { select: { id: true, name: true } } },
    });
    if (!row) throw new NotFoundException(`Expense ${id} not found`);
    return this.toDto(row as ExpenseRow, await this.projectNo(row.projectId));
  }

  async create(dto: CreateExpenseDto) {
    const row = await this.prisma.expense.create({
      data: {
        number: await this.nextNumber(),
        type: dto.type ?? EXPENSE_TYPE_SAMPLE_FEE,
        status: dto.status ?? "pending",
        customerId: dto.customerId ?? null,
        projectId: dto.projectId ?? null,
        sourceTaskId: dto.sourceTaskId ?? null,
        paymentMethod: dto.paymentMethod ?? null,
        transactionNo: dto.transactionNo ?? null,
        payerName: dto.payerName ?? null,
        payerBank: dto.payerBank ?? null,
        payerAccount: dto.payerAccount ?? null,
        currencyCode: dto.currencyCode ?? "CNY",
        fundAccount: dto.fundAccount ?? null,
        remittanceAmount: dto.remittanceAmount ?? null,
        receivedAmount: dto.receivedAmount ?? null,
        attachments: (dto.attachments ?? []) as unknown as Prisma.InputJsonValue,
        linkType: dto.linkType ?? null,
        linkId: dto.linkId ?? null,
        receivedAt: dto.receivedAt ? new Date(dto.receivedAt) : null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        description: dto.description ?? null,
      },
      include: { customer: { select: { id: true, name: true } } },
    });
    return this.toDto(row as ExpenseRow, await this.projectNo(row.projectId));
  }

  async update(id: string, dto: UpdateExpenseDto) {
    await this.ensureExists(id);
    const row = await this.prisma.expense.update({
      where: { id },
      data: {
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.customerId !== undefined ? { customerId: dto.customerId } : {}),
        ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
        ...(dto.sourceTaskId !== undefined ? { sourceTaskId: dto.sourceTaskId } : {}),
        ...(dto.paymentMethod !== undefined ? { paymentMethod: dto.paymentMethod } : {}),
        ...(dto.transactionNo !== undefined ? { transactionNo: dto.transactionNo } : {}),
        ...(dto.payerName !== undefined ? { payerName: dto.payerName } : {}),
        ...(dto.payerBank !== undefined ? { payerBank: dto.payerBank } : {}),
        ...(dto.payerAccount !== undefined ? { payerAccount: dto.payerAccount } : {}),
        ...(dto.currencyCode !== undefined ? { currencyCode: dto.currencyCode } : {}),
        ...(dto.fundAccount !== undefined ? { fundAccount: dto.fundAccount } : {}),
        ...(dto.remittanceAmount !== undefined ? { remittanceAmount: dto.remittanceAmount } : {}),
        ...(dto.receivedAmount !== undefined ? { receivedAmount: dto.receivedAmount } : {}),
        ...(dto.attachments !== undefined
          ? { attachments: (dto.attachments ?? []) as unknown as Prisma.InputJsonValue }
          : {}),
        ...(dto.linkType !== undefined ? { linkType: dto.linkType } : {}),
        ...(dto.linkId !== undefined ? { linkId: dto.linkId } : {}),
        ...(dto.receivedAt !== undefined
          ? { receivedAt: dto.receivedAt ? new Date(dto.receivedAt) : null }
          : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      },
      include: { customer: { select: { id: true, name: true } } },
    });
    return this.toDto(row as ExpenseRow, await this.projectNo(row.projectId));
  }

  async remove(id: string) {
    await this.ensureExists(id);
    await this.prisma.expense.delete({ where: { id } });
  }

  private async ensureExists(id: string) {
    const row = await this.prisma.expense.findUnique({ where: { id }, select: { id: true } });
    if (!row) throw new NotFoundException(`Expense ${id} not found`);
  }

  private async nextNumber() {
    const now = new Date();
    const prefix = `F${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const last = await this.prisma.expense.findFirst({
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

  private async projectNo(projectId: string | null) {
    if (!projectId) return null;
    const row = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { no: true },
    });
    return row?.no || null;
  }

  private toDto(row: ExpenseRow, projectNo: string | null = null) {
    const attachments = Array.isArray(row.attachments)
      ? (row.attachments as ExpenseAttachment[])
      : [];
    return {
      id: row.id,
      number: row.number,
      type: row.type,
      status: row.status,
      customerId: row.customerId,
      customerName: row.customer?.name ?? null,
      projectId: row.projectId,
      projectNo,
      sourceTaskId: row.sourceTaskId,
      paymentMethod: row.paymentMethod,
      transactionNo: row.transactionNo,
      payerName: row.payerName,
      payerBank: row.payerBank,
      payerAccount: row.payerAccount,
      currencyCode: row.currencyCode,
      fundAccount: row.fundAccount,
      remittanceAmount: row.remittanceAmount == null ? null : Number(row.remittanceAmount),
      receivedAmount: row.receivedAmount == null ? null : Number(row.receivedAmount),
      attachments,
      linkType: row.linkType,
      linkId: row.linkId,
      receivedAt: row.receivedAt?.toISOString() ?? null,
      dueDate: row.dueDate?.toISOString() ?? null,
      description: row.description,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
