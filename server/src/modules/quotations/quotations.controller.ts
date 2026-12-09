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
import { SalesOrdersService } from "../sales-orders/sales-orders.service";
import { QuotationsService } from "./quotations.service";
import { CreateQuotationDto } from "./dto/create-quotation.dto";
import { UpdateQuotationDto } from "./dto/update-quotation.dto";
import { ReplaceQuotationLinesDto } from "./dto/quotation-line.dto";
import {
  CreateQuotationFeedbackDto,
  UpdateQuotationFeedbackDto,
} from "./dto/quotation-feedback.dto";

@Controller("quotations")
export class QuotationsController {
  constructor(
    private readonly svc: QuotationsService,
    private readonly salesOrders: SalesOrdersService,
  ) {}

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

  @Get(":id/feedbacks")
  listFeedbacks(@Param("id") id: string) {
    return this.svc.listFeedbacks(id);
  }

  @Post(":id/feedbacks")
  @HttpCode(201)
  @UseGuards(MemberGuard)
  createFeedback(@Param("id") id: string, @Body() dto: CreateQuotationFeedbackDto) {
    return this.svc.createFeedback(id, dto);
  }

  @Patch(":id/feedbacks/:feedbackId")
  @UseGuards(MemberGuard)
  updateFeedback(
    @Param("id") id: string,
    @Param("feedbackId") feedbackId: string,
    @Body() dto: UpdateQuotationFeedbackDto,
  ) {
    return this.svc.updateFeedback(id, feedbackId, dto);
  }

  @Get(":id/revisions")
  listRevisions(@Param("id") id: string) {
    return this.svc.listRevisions(id);
  }

  @Post(":id/orders")
  @HttpCode(201)
  @UseGuards(MemberGuard)
  createOrder(@Param("id") id: string) {
    return this.salesOrders.createFromQuotation(id);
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
