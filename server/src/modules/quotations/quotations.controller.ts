import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import { MemberGuard } from "../auth/member.guard";
import { QuotationsService } from "./quotations.service";
import { CreateQuotationDto } from "./dto/create-quotation.dto";
import { UpdateQuotationDto } from "./dto/update-quotation.dto";
import { ReplaceQuotationLinesDto } from "./dto/quotation-line.dto";

@Controller("quotations")
export class QuotationsController {
  constructor(private readonly svc: QuotationsService) {}

  @Get()
  list() {
    return this.svc.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.svc.findOne(id);
  }

  @Get(":id/lines")
  listLines(@Param("id") id: string) {
    return this.svc.listLines(id);
  }

  @Put(":id/lines")
  @UseGuards(MemberGuard)
  replaceLines(@Param("id") id: string, @Body() dto: ReplaceQuotationLinesDto) {
    return this.svc.replaceLines(id, dto.lines);
  }

  @Post()
  @HttpCode(201)
  @UseGuards(MemberGuard)
  create(@Body() dto: CreateQuotationDto) {
    return this.svc.create(dto);
  }

  @Patch(":id")
  @UseGuards(MemberGuard)
  update(@Param("id") id: string, @Body() dto: UpdateQuotationDto) {
    return this.svc.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  @UseGuards(MemberGuard)
  async remove(@Param("id") id: string) {
    await this.svc.remove(id);
  }
}
