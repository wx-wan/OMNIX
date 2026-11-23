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
  Req,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";
import { MemberGuard } from "../auth/member.guard";
import { CustomersService } from "./customers.service";
import { CustomerOperationsService } from "./customer-operations.service";
import { CustomerRecycleService } from "./customer-recycle.service";
import {
  CreateCustomerContactDto,
  CreateCustomerDto,
  ListCustomersQuery,
  UpdateCustomerDto,
} from "./dto/customer.dto";
import {
  AssignDto,
  ClaimDto,
  CustomerActivityDto,
  CustomerSettingDto,
  SetPoolDto,
  TransferDto,
} from "./dto/customer-operations.dto";

@Controller("customers")
export class CustomersController {
  constructor(
    private readonly svc: CustomersService,
    private readonly operations: CustomerOperationsService,
    private readonly recycle: CustomerRecycleService,
  ) {}

  private actor(req: Request) {
    return (req.session as { userId?: string }).userId;
  }

  // ---- 静态路径端点必须在 /:id 之前注册 ----

  /** 回收配置（全局 + 成员级 + 可选成员列表） */
  @Get("settings")
  getSettings(@Req() req: Request) {
    return this.operations.getSettings(this.actor(req)!);
  }

  @Patch("settings")
  @UseGuards(MemberGuard)
  updateGlobalSettings(@Req() req: Request, @Body() dto: CustomerSettingDto) {
    return this.operations.updateGlobalSettings(this.actor(req)!, dto);
  }

  @Patch("settings/:userId")
  @UseGuards(MemberGuard)
  updateMemberSettings(@Req() req: Request, @Param("userId") userId: string, @Body() dto: CustomerSettingDto) {
    return this.operations.updateMemberSettings(this.actor(req)!, userId, dto);
  }

  /** 任务日志 / 手动回收 */
  @Get("jobs")
  listJobs() {
    return this.recycle.listJobs();
  }

  @Post("recycle/run")
  @HttpCode(200)
  @UseGuards(MemberGuard)
  runRecycle(@Req() req: Request) {
    return this.operations.assertConfigure(this.actor(req)!).then(() => this.recycle.runRecycle());
  }

  @Post("warning/run")
  @HttpCode(200)
  @UseGuards(MemberGuard)
  runWarning(@Req() req: Request) {
    return this.operations.assertConfigure(this.actor(req)!).then(() => this.recycle.runWarning());
  }

  // ---- 客户 CRUD ----

  @Get()
  list(@Query() query: ListCustomersQuery, @Req() req: Request) {
    return this.svc.list(query, this.actor(req));
  }

  @Post()
  @HttpCode(201)
  @UseGuards(MemberGuard)
  create(@Req() req: Request, @Body() dto: CreateCustomerDto) {
    return this.svc.create(dto, this.actor(req));
  }

  @Get(":id")
  getOne(@Param("id") id: string, @Req() req: Request) {
    return this.svc.getOne(id, this.actor(req));
  }

  @Patch(":id")
  @UseGuards(MemberGuard)
  update(@Req() req: Request, @Param("id") id: string, @Body() dto: UpdateCustomerDto) {
    return this.svc.update(id, dto, this.actor(req));
  }

  @Delete(":id")
  @HttpCode(204)
  @UseGuards(MemberGuard)
  remove(@Req() req: Request, @Param("id") id: string) {
    return this.svc.remove(id, this.actor(req));
  }

  // ---- 归属流转 / 跟进 / 历史 / 保护 ----

  @Post(":id/claim")
  @HttpCode(200)
  @UseGuards(MemberGuard)
  claim(@Req() req: Request, @Param("id") id: string, @Body() _dto: ClaimDto) {
    return this.operations.claim(this.actor(req)!, id);
  }

  @Post(":id/release")
  @HttpCode(200)
  @UseGuards(MemberGuard)
  release(@Req() req: Request, @Param("id") id: string, @Body() dto: ClaimDto) {
    return this.operations.release(this.actor(req)!, id, dto?.reason);
  }

  @Post(":id/transfer")
  @HttpCode(200)
  @UseGuards(MemberGuard)
  transfer(@Req() req: Request, @Param("id") id: string, @Body() dto: TransferDto) {
    return this.operations.transfer(this.actor(req)!, id, dto);
  }

  @Patch(":id/assign")
  @UseGuards(MemberGuard)
  assign(@Req() req: Request, @Param("id") id: string, @Body() dto: AssignDto) {
    return this.operations.assign(this.actor(req)!, id, dto);
  }

  @Get(":id/activities")
  listActivities(@Req() req: Request, @Param("id") id: string) {
    return this.operations.listActivities(this.actor(req)!, id);
  }

  @Post(":id/activities")
  @HttpCode(201)
  @UseGuards(MemberGuard)
  addActivity(@Req() req: Request, @Param("id") id: string, @Body() dto: CustomerActivityDto) {
    return this.operations.addActivity(this.actor(req)!, id, dto);
  }

  @Get(":id/history")
  listHistory(@Req() req: Request, @Param("id") id: string) {
    return this.operations.listHistory(this.actor(req)!, id);
  }

  @Get(":id/protection")
  checkProtection(@Param("id") id: string) {
    return this.operations.checkProtection(id);
  }

  @Patch(":id/pool")
  @UseGuards(MemberGuard)
  setPool(@Req() req: Request, @Param("id") id: string, @Body() dto: SetPoolDto) {
    return this.svc.setPool(id, dto.pool, this.actor(req));
  }

  // ---- 客户下联系人 ----

  @Post(":id/contacts")
  @HttpCode(201)
  @UseGuards(MemberGuard)
  addContact(@Req() req: Request, @Param("id") id: string, @Body() dto: CreateCustomerContactDto) {
    return this.svc.addContact(id, dto, this.actor(req));
  }

  @Delete(":id/contacts/:contactId")
  @HttpCode(204)
  @UseGuards(MemberGuard)
  removeContact(@Req() req: Request, @Param("id") id: string, @Param("contactId") contactId: string) {
    return this.svc.removeContact(id, contactId, this.actor(req));
  }
}
