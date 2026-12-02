import { IsIn, IsObject, IsOptional, IsString } from "class-validator";

export const TEMPLATE_DOC_TYPES = ["quotation"] as const;

/** 创建导出模板：名称 + 适用单据 + Univer 工作簿快照。 */
export class CreateQuotationTemplateDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsIn(TEMPLATE_DOC_TYPES)
  docType?: string;

  @IsObject()
  sheetSnapshot: Record<string, unknown>;
}
