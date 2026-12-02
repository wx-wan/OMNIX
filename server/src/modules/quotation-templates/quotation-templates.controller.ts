import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { MemberGuard } from "../auth/member.guard";
import { QuotationTemplatesService } from "./quotation-templates.service";
import { CreateQuotationTemplateDto } from "./dto/create-quotation-template.dto";
import { UpdateQuotationTemplateDto } from "./dto/update-quotation-template.dto";

/** 导出模板 API（前端经 /api 前缀调用）。 */
@Controller("quotation-templates")
export class QuotationTemplatesController {
  constructor(private readonly svc: QuotationTemplatesService) {}

  @Get()
  list(@Query("docType") docType?: string) {
    return this.svc.list(docType);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.svc.getOne(id);
  }

  @Post()
  @UseGuards(MemberGuard)
  create(@Body() dto: CreateQuotationTemplateDto) {
    return this.svc.create(dto);
  }

  @Patch(":id")
  @UseGuards(MemberGuard)
  update(@Param("id") id: string, @Body() dto: UpdateQuotationTemplateDto) {
    return this.svc.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  @UseGuards(MemberGuard)
  async remove(@Param("id") id: string) {
    await this.svc.remove(id);
  }
}
