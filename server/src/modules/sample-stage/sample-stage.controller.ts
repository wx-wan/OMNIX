import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { MemberGuard } from "../auth/member.guard";
import { SampleStageService } from "./sample-stage.service";
import {
  CreateDesignConfirmationDto,
  CreateDesignOrderDto,
  CreateSampleOrderDto,
  CreateSampleRequestDto,
  UpdateDesignConfirmationDto,
  UpdateDesignOrderDto,
  UpdateSampleOrderDto,
  UpdateSampleRequestDto,
} from "./sample-stage.dto";

type AuthedRequest = Request & { session: { userId?: string } };
const actor = (req: AuthedRequest) => req.session?.userId;

@Controller("sample-stage")
export class SampleStageController {
  constructor(private readonly svc: SampleStageService) {}

  @Get("sample-requests")
  listSampleRequests(
    @Query("projectId") projectId?: string,
    @Query("sourceTaskId") sourceTaskId?: string,
    @Query("projectProductId") projectProductId?: string,
  ) {
    return this.svc.listSampleRequests({ projectId, sourceTaskId, projectProductId });
  }

  @Get("sample-requests/:id")
  getSampleRequest(@Param("id") id: string) {
    return this.svc.getSampleRequest(id);
  }

  @Post("sample-requests")
  @HttpCode(201)
  @UseGuards(MemberGuard)
  createSampleRequest(@Body() dto: CreateSampleRequestDto, @Req() req: AuthedRequest) {
    return this.svc.createSampleRequest(dto, actor(req));
  }

  @Patch("sample-requests/:id")
  @UseGuards(MemberGuard)
  updateSampleRequest(@Param("id") id: string, @Body() dto: UpdateSampleRequestDto) {
    return this.svc.updateSampleRequest(id, dto);
  }

  @Get("design-orders")
  listDesignOrders(
    @Query("projectId") projectId?: string,
    @Query("sourceTaskId") sourceTaskId?: string,
    @Query("projectProductId") projectProductId?: string,
  ) {
    return this.svc.listDesignOrders({ projectId, sourceTaskId, projectProductId });
  }

  @Get("design-orders/:id")
  getDesignOrder(@Param("id") id: string) {
    return this.svc.getDesignOrder(id);
  }

  @Post("design-orders")
  @HttpCode(201)
  @UseGuards(MemberGuard)
  createDesignOrder(@Body() dto: CreateDesignOrderDto, @Req() req: AuthedRequest) {
    return this.svc.createDesignOrder(dto, actor(req));
  }

  @Patch("design-orders/:id")
  @UseGuards(MemberGuard)
  updateDesignOrder(@Param("id") id: string, @Body() dto: UpdateDesignOrderDto) {
    return this.svc.updateDesignOrder(id, dto);
  }

  @Get("sample-orders")
  listSampleOrders(
    @Query("projectId") projectId?: string,
    @Query("sourceTaskId") sourceTaskId?: string,
    @Query("projectProductId") projectProductId?: string,
    @Query("mode") mode?: string,
  ) {
    return this.svc.listSampleOrders({ projectId, sourceTaskId, projectProductId, mode });
  }

  @Get("sample-orders/:id")
  getSampleOrder(@Param("id") id: string) {
    return this.svc.getSampleOrder(id);
  }

  @Post("sample-orders")
  @HttpCode(201)
  @UseGuards(MemberGuard)
  createSampleOrder(@Body() dto: CreateSampleOrderDto, @Req() req: AuthedRequest) {
    return this.svc.createSampleOrder(dto, actor(req));
  }

  @Patch("sample-orders/:id")
  @UseGuards(MemberGuard)
  updateSampleOrder(@Param("id") id: string, @Body() dto: UpdateSampleOrderDto) {
    return this.svc.updateSampleOrder(id, dto);
  }

  // —— 设计确认 ——
  @Get("design-confirmations")
  listDesignConfirmations(
    @Query("projectId") projectId?: string,
    @Query("sourceTaskId") sourceTaskId?: string,
    @Query("projectProductId") projectProductId?: string,
  ) {
    return this.svc.listDesignConfirmations({ projectId, sourceTaskId, projectProductId });
  }

  @Get("design-confirmations/:id")
  getDesignConfirmation(@Param("id") id: string) {
    return this.svc.getDesignConfirmation(id);
  }

  @Post("design-confirmations")
  @HttpCode(201)
  @UseGuards(MemberGuard)
  createDesignConfirmation(@Body() dto: CreateDesignConfirmationDto, @Req() req: AuthedRequest) {
    return this.svc.createDesignConfirmation(dto, actor(req));
  }

  @Patch("design-confirmations/:id")
  @UseGuards(MemberGuard)
  updateDesignConfirmation(@Param("id") id: string, @Body() dto: UpdateDesignConfirmationDto) {
    return this.svc.updateDesignConfirmation(id, dto);
  }
}
