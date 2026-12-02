import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { MemberGuard } from "../auth/member.guard";
import { ProjectProductsService } from "./project-products.service";
import {
  CreateProjectProductAttachmentDto,
  CreateProjectProductDto,
  CreateProjectProductSpecDto,
  PromoteProjectProductDto,
  UpdateProjectProductDto,
  UpsertProjectProductProcessesDto,
} from "./dto/product-master.dto";

@Controller("project-products")
export class ProjectProductsController {
  constructor(private readonly svc: ProjectProductsService) {}

  private actor(req: Request) {
    return (req.session as { userId?: string } | undefined)?.userId;
  }

  @Get()
  list(
    @Query("projectId") projectId?: string,
    @Query("productId") productId?: string,
    @Query("sourceTaskId") sourceTaskId?: string,
    @Query("categoryId") categoryId?: string,
    @Query("status") status?: string,
    @Query("includeRemoved") includeRemoved?: string,
  ) {
    return this.svc.list({
      projectId,
      productId,
      sourceTaskId,
      categoryId,
      status,
      includeRemoved: includeRemoved === "true",
    });
  }

  @Get(":id")
  getOne(@Param("id") id: string) {
    return this.svc.getOne(id);
  }

  @Post()
  @UseGuards(MemberGuard)
  create(@Body() dto: CreateProjectProductDto, @Req() req: Request) {
    return this.svc.create(dto, this.actor(req));
  }

  @Patch(":id")
  @UseGuards(MemberGuard)
  update(@Param("id") id: string, @Body() dto: UpdateProjectProductDto) {
    return this.svc.update(id, dto);
  }

  @Delete(":id")
  @UseGuards(MemberGuard)
  remove(@Param("id") id: string) {
    return this.svc.remove(id);
  }

  @Get(":id/spec-snapshots")
  listSpecSnapshots(@Param("id") id: string) {
    return this.svc.listSpecSnapshots(id);
  }

  @Post(":id/spec-snapshots")
  @UseGuards(MemberGuard)
  addSpecSnapshot(
    @Param("id") id: string,
    @Body() dto: CreateProjectProductSpecDto,
  ) {
    return this.svc.addSpecSnapshot(id, dto);
  }

  @Get(":id/processes")
  listProcesses(@Param("id") id: string) {
    return this.svc.listProcesses(id);
  }

  @Put(":id/processes")
  @UseGuards(MemberGuard)
  upsertProcesses(
    @Param("id") id: string,
    @Body() dto: UpsertProjectProductProcessesDto,
  ) {
    return this.svc.upsertProcesses(id, dto);
  }

  @Get(":id/attachments")
  listAttachments(@Param("id") id: string) {
    return this.svc.listAttachments(id);
  }

  @Post(":id/attachments")
  @UseGuards(MemberGuard)
  addAttachment(
    @Param("id") id: string,
    @Body() dto: CreateProjectProductAttachmentDto,
    @Req() req: Request,
  ) {
    return this.svc.addAttachment(id, dto, this.actor(req));
  }

  @Delete(":id/attachments/:attachmentId")
  @UseGuards(MemberGuard)
  deleteAttachment(
    @Param("id") id: string,
    @Param("attachmentId") attachmentId: string,
  ) {
    return this.svc.deleteAttachment(id, attachmentId);
  }

  @Post(":id/promote")
  @UseGuards(MemberGuard)
  promoteToMaster(
    @Param("id") id: string,
    @Body() dto: PromoteProjectProductDto,
    @Req() req: Request,
  ) {
    return this.svc.promoteToMaster(id, dto, this.actor(req));
  }
}
