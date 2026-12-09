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
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { MemberGuard } from "../auth/member.guard";
import { ProductsService } from "../products/products.service";
import { SubmitTaskProductsDto } from "../products/dto/product-master.dto";
import { TasksService } from "./tasks.service";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";
import { BulkCompleteTasksDto } from "./dto/bulk-complete-tasks.dto";

@Controller("tasks")
export class TasksController {
  constructor(
    private readonly svc: TasksService,
    private readonly products: ProductsService,
  ) {}

  @Get()
  list(@Query("projectId") projectId?: string) {
    return this.svc.list(projectId);
  }

  @Post()
  @HttpCode(201)
  @UseGuards(MemberGuard)
  create(@Body() dto: CreateTaskDto) {
    return this.svc.create(dto);
  }

  @Patch("bulk/complete")
  @UseGuards(MemberGuard)
  bulkComplete(@Body() dto: BulkCompleteTasksDto) {
    return this.svc.bulkComplete(dto.ids);
  }

  /** 「产品需求梳理」表单回填：读取 project_products，不读产品主档。 */
  @Get(":id/products")
  listProducts(@Param("id") id: string) {
    return this.products.listTaskProducts(id);
  }

  /**
   * 「产品需求梳理」任务整表提交：只写 project_products + 规格快照。
   * 产品主档不再归属项目；projectId/sourceTaskId 由服务端从 Task 反查，前端不传。
   */
  @Post(":id/products")
  @UseGuards(MemberGuard)
  createProducts(
    @Param("id") id: string,
    @Body() dto: SubmitTaskProductsDto,
    @Req() req: Request,
  ) {
    const actorId = (req.session as { userId?: string } | undefined)?.userId;
    return this.products.createFromTask(id, dto, actorId);
  }

  @Get(":id/contact")
  getContact(@Param("id") id: string) {
    return this.svc.getContactId(id);
  }

  @Patch(":id/contact")
  @UseGuards(MemberGuard)
  setContact(@Param("id") id: string, @Body() dto: { contactId: string | null }) {
    return this.svc.setContactId(id, dto.contactId);
  }

  /** 批注已读状态：按当前用户记录每个字段标签的已读条数。 */
  @Get(":id/annotation-reads")
  getAnnotationReads(@Param("id") id: string, @Req() req: Request) {
    const userId = (req.session as { userId?: string } | undefined)?.userId;
    return this.svc.getAnnotationReads(id, userId);
  }

  @Put(":id/annotation-reads")
  @UseGuards(MemberGuard)
  setAnnotationReads(
    @Param("id") id: string,
    @Body() dto: { reads?: Record<string, number> },
    @Req() req: Request,
  ) {
    const userId = (req.session as { userId?: string } | undefined)?.userId;
    return this.svc.setAnnotationReads(id, userId, dto.reads ?? {});
  }

  @Patch(":id")
  @UseGuards(MemberGuard)
  update(@Param("id") id: string, @Body() dto: UpdateTaskDto) {
    return this.svc.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  @UseGuards(MemberGuard)
  async remove(@Param("id") id: string) {
    await this.svc.remove(id);
  }
}
