import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateQuotationDto } from "./dto/create-quotation.dto";
import { UpdateQuotationDto } from "./dto/update-quotation.dto";
import { QuotationLineInput } from "./dto/quotation-line.dto";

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
}
