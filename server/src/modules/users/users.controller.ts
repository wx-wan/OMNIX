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
} from "@nestjs/common";
import { Request } from "express";
import {
  CreateUserDto,
  ListAuditLogsQuery,
  ListUsersQuery,
  UpdateUserDto,
  UpdateUserRoleDto,
} from "./dto/users.dto";
import { UsersService } from "./users.service";

@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: ListUsersQuery, @Req() req: Request) {
    return this.users.list(query, req.session.userId!);
  }

  /** 审计日志放在 /:id 之前注册，避免 "audit-logs" 被当成 id。 */
  @Get("audit-logs")
  auditLogs(@Query() query: ListAuditLogsQuery, @Req() req: Request) {
    return this.users.auditLogs(query, req.session.userId!);
  }

  @Get(":id")
  getOne(@Param("id") id: string, @Req() req: Request) {
    return this.users.getOne(id, req.session.userId!);
  }

  @Post()
  create(@Body() dto: CreateUserDto, @Req() req: Request) {
    return this.users.create(dto, req.session.userId!);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateUserDto, @Req() req: Request) {
    return this.users.update(id, dto, req.session.userId!);
  }

  @Patch(":id/role")
  updateRole(@Param("id") id: string, @Body() dto: UpdateUserRoleDto, @Req() req: Request) {
    return this.users.updateRole(id, dto.role, req.session.userId!);
  }

  @Delete(":id")
  archive(@Param("id") id: string, @Req() req: Request) {
    return this.users.archive(id, req.session.userId!);
  }

  @Post(":id/restore")
  @HttpCode(200)
  restore(@Param("id") id: string, @Req() req: Request) {
    return this.users.restore(id, req.session.userId!);
  }
}
