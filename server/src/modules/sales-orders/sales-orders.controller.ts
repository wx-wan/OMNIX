import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { MemberGuard } from "../auth/member.guard";
import { CreateSalesOrderDto } from "./dto/sales-order.dto";
import { SalesOrdersService } from "./sales-orders.service";

@Controller("sales-orders")
export class SalesOrdersController {
  constructor(private readonly svc: SalesOrdersService) {}

  @Get()
  list(@Query("quotationId") quotationId?: string) {
    return this.svc.list(quotationId);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.svc.findOne(id);
  }

  @Post()
  @HttpCode(201)
  @UseGuards(MemberGuard)
  create(@Body() dto: CreateSalesOrderDto) {
    return this.svc.create(dto);
  }
}
