import { Body, Controller, Get, Param, Patch, Post, Req } from "@nestjs/common";
import { Request } from "express";
import { RbacService } from "./rbac.service";
import { CreateRoleDto, MemberRolesDto, RolePermissionsDto, UpdateRoleDto } from "./dto/rbac.dto";

@Controller("rbac")
export class RbacController {
  constructor(private readonly svc: RbacService) {}

  private actor(req: Request) {
    return (req.session as { userId?: string }).userId!;
  }

  @Get("me")
  myAccess(@Req() req: Request) { return this.svc.getMyAccess(this.actor(req)); }

  @Get("roles")
  listRoles(@Req() req: Request) { return this.svc.listRoles(this.actor(req)); }

  @Get("permissions")
  listPermissions(@Req() req: Request) { return this.svc.listPermissions(this.actor(req)); }

  @Post("roles")
  createRole(@Req() req: Request, @Body() dto: CreateRoleDto) {
    return this.svc.createRole(this.actor(req), dto);
  }

  @Get("roles/:roleId")
  getRole(@Req() req: Request, @Param("roleId") roleId: string) {
    return this.svc.getRole(this.actor(req), roleId);
  }

  @Patch("roles/:roleId")
  updateRole(@Req() req: Request, @Param("roleId") roleId: string, @Body() dto: UpdateRoleDto) {
    return this.svc.updateRole(this.actor(req), roleId, dto);
  }

  @Patch("roles/:roleId/permissions")
  setRolePermissions(@Req() req: Request, @Param("roleId") roleId: string, @Body() dto: RolePermissionsDto) {
    return this.svc.setRolePermissions(this.actor(req), roleId, dto.codes);
  }

  @Get("roles/:roleId/members")
  listRoleMembers(@Req() req: Request, @Param("roleId") roleId: string) {
    return this.svc.listRoleMembers(this.actor(req), roleId);
  }

  @Get("member-roles")
  listAllMemberRoles(@Req() req: Request) { return this.svc.listAllMemberRoles(this.actor(req)); }

  @Get("members/:userId/roles")
  getMemberRoles(@Req() req: Request, @Param("userId") userId: string) {
    return this.svc.getMemberRoles(this.actor(req), userId);
  }

  @Patch("members/:userId/roles")
  setMemberRoles(@Req() req: Request, @Param("userId") userId: string, @Body() dto: MemberRolesDto) {
    return this.svc.setMemberRoles(this.actor(req), userId, dto.roleIds);
  }
}
