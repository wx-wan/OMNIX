import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateQuotationTemplateDto } from "./dto/create-quotation-template.dto";
import { UpdateQuotationTemplateDto } from "./dto/update-quotation-template.dto";

/** 导出模板 CRUD。模板与单据实例严格分离，按单编辑不会回写模板快照。 */
@Injectable()
export class QuotationTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  list(docType?: string) {
    return this.prisma.quotationTemplate.findMany({
      where: docType ? { docType } : undefined,
      orderBy: [{ docType: "asc" }, { createdAt: "asc" }, { name: "asc" }],
    });
  }

  async getOne(id: string) {
    const template = await this.prisma.quotationTemplate.findUnique({ where: { id } });
    if (!template) throw new NotFoundException(`QuotationTemplate ${id} not found`);
    return template;
  }

  create(dto: CreateQuotationTemplateDto) {
    return this.prisma.quotationTemplate.create({
      data: {
        name: dto.name,
        docType: dto.docType ?? "quotation",
        sheetSnapshot: dto.sheetSnapshot as Prisma.InputJsonValue,
      },
    });
  }

  async update(id: string, dto: UpdateQuotationTemplateDto) {
    await this.getOne(id);
    return this.prisma.quotationTemplate.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.docType !== undefined ? { docType: dto.docType } : {}),
        ...(dto.sheetSnapshot !== undefined
          ? { sheetSnapshot: dto.sheetSnapshot as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  async remove(id: string) {
    await this.getOne(id);
    await this.prisma.quotation.updateMany({
      where: { templateId: id },
      data: { templateId: null },
    });
    return this.prisma.quotationTemplate.delete({ where: { id } });
  }
}
