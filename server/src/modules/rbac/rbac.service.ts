import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import {
  CONTACT_PERMISSION_CODES,
  DataScope,
  SYSTEM_ROLES,
  VIEWER_PERMISSION_CODES,
} from "./rbac.constants";

export type MyAccess = {
  userId: string;
  systemRole: string;
  businessRoles: string[];
  permissionCodes: string[];
  dataScope: DataScope;
};

@Injectable()
export class RbacService {
  constructor(private readonly prisma: PrismaService) {}

  async assertManage(actorId: string) {
    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
      select: { role: true, archived: true },
    });
    if (
      !actor ||
      actor.archived ||
      !["admin", "super_admin"].includes(actor.role ?? "")
    ) {
      throw new ForbiddenException("需要管理员权限");
    }
  }

  async getMyAccess(userId: string): Promise<MyAccess> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, archived: true },
    });
    if (!user || user.archived) {
      throw new ForbiddenException("无权访问");
    }
    const systemRole = user.role ?? "member";
    if (systemRole === "super_admin" || systemRole === "admin") {
      return { userId, systemRole, businessRoles: [], permissionCodes: [...CONTACT_PERMISSION_CODES], dataScope: "all" };
    }
    if (systemRole === "viewer") {
      return { userId, systemRole, businessRoles: [], permissionCodes: [...VIEWER_PERMISSION_CODES], dataScope: "own_public" };
    }

    const assignments = await this.prisma.rbacMemberRole.findMany({ where: { userId }, select: { roleId: true } });
    const roles = assignments.length
      ? await this.prisma.rbacRole.findMany({ where: { id: { in: assignments.map((a) => a.roleId) }, active: true } })
      : [];
    const permissionCodes = new Set<string>();
    if (roles.length) {
      const grants = await this.prisma.rbacRolePermission.findMany({
        where: { roleId: { in: roles.map((r) => r.id) }, granted: true },
        select: { permissionId: true },
      });
      if (grants.length) {
        const permissions = await this.prisma.rbacPermission.findMany({
          where: { id: { in: grants.map((g) => g.permissionId) }, active: true },
          select: { code: true },
        });
        permissions.forEach((p) => permissionCodes.add(p.code));
      }
    }
    const scopes = roles.map((r) => r.dataScope as DataScope);
    const dataScope: DataScope = scopes.includes("all")
      ? "all"
      : scopes.includes("own_public")
        ? "own_public"
        : "own";
    return {
      userId,
      systemRole,
      businessRoles: roles.map((r) => r.code),
      permissionCodes: [...permissionCodes],
      dataScope,
    };
  }

  async hasPermission(userId: string, code: string) {
    const access = await this.getMyAccess(userId);
    return access.permissionCodes.includes(code);
  }

  async listRoles(actorId: string) {
    await this.assertManage(actorId);
    const roles = await this.prisma.rbacRole.findMany({ orderBy: [{ type: "asc" }, { code: "asc" }] });
    const [memberRows, permissionRows] = await Promise.all([
      this.prisma.rbacMemberRole.findMany({ select: { roleId: true } }),
      this.prisma.rbacRolePermission.findMany({ where: { granted: true }, select: { roleId: true } }),
    ]);
    return roles.map((role) => ({
      ...role,
      members: memberRows.filter((m) => m.roleId === role.id).length,
      permissions: permissionRows.filter((p) => p.roleId === role.id).length,
    }));
  }

  async getRole(actorId: string, roleId: string) {
    await this.assertManage(actorId);
    const role = await this.prisma.rbacRole.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException("角色不存在");
    const [permissions, assignments, changes] = await Promise.all([
      this.prisma.rbacRolePermission.findMany({ where: { roleId } }),
      this.prisma.rbacMemberRole.findMany({ where: { roleId }, select: { userId: true } }),
      this.prisma.rbacRoleChange.findMany({ where: { roleId }, orderBy: { createdAt: "desc" }, take: 50 }),
    ]);
    const permissionDefs = await this.prisma.rbacPermission.findMany({ orderBy: { code: "asc" } });
    const members = assignments.length
      ? await this.prisma.user.findMany({
          where: { id: { in: assignments.map((a) => a.userId) } },
          select: { id: true, name: true, email: true, role: true, position: true },
          orderBy: { name: "asc" },
        })
      : [];
    return {
      role,
      permissions: permissionDefs.map((p) => ({
        ...p,
        granted: permissions.find((x) => x.permissionId === p.id)?.granted ?? false,
      })),
      members,
      changes,
    };
  }

  async listPermissions(actorId: string) {
    await this.assertManage(actorId);
    return this.prisma.rbacPermission.findMany({ where: { active: true }, orderBy: [{ module: "asc" }, { code: "asc" }] });
  }

  async createRole(
    actorId: string,
    dto: { code: string; name: string; nameZh?: string; description?: string; dataScope?: DataScope },
  ) {
    await this.assertManage(actorId);
    const code = dto.code.trim().toLowerCase();
    if (!/^[a-z0-9_-]+$/.test(code)) throw new BadRequestException("角色编码只能包含小写字母、数字、下划线和连字符");
    if (SYSTEM_ROLES.includes(code as (typeof SYSTEM_ROLES)[number])) throw new BadRequestException("系统身份不能作为业务角色创建");
    const role = await this.prisma.rbacRole.create({
      data: {
        id: `role-${code}`,
        code,
        name: dto.name,
        nameZh: dto.nameZh,
        description: dto.description,
        type: "business",
        builtIn: false,
        active: true,
        dataScope: dto.dataScope ?? "own_public",
      },
    });
    await this.log(role.id, "create", { code, name: dto.name }, actorId);
    return role;
  }

  async updateRole(
    actorId: string,
    roleId: string,
    dto: { name?: string; nameZh?: string; description?: string; dataScope?: DataScope; active?: boolean },
  ) {
    await this.assertManage(actorId);
    const role = await this.prisma.rbacRole.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException("角色不存在");
    if (dto.active === false && ["super_admin", "admin", "viewer"].includes(role.code)) {
      throw new ForbiddenException("系统内置身份不能停用");
    }
    const updated = await this.prisma.rbacRole.update({ where: { id: roleId }, data: dto });
    await this.log(roleId, "update", dto, actorId);
    return updated;
  }

  async deleteRole(actorId: string, roleId: string) {
    await this.assertManage(actorId);
    const role = await this.prisma.rbacRole.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException("角色不存在");
    if (role.builtIn) throw new ForbiddenException("内置角色不能删除，请使用停用");
    const members = await this.prisma.rbacMemberRole.count({ where: { roleId } });
    if (members) throw new BadRequestException("仍有成员使用该角色，不能删除");
    await this.prisma.$transaction([
      this.prisma.rbacRolePermission.deleteMany({ where: { roleId } }),
      this.prisma.rbacRoleChange.deleteMany({ where: { roleId } }),
      this.prisma.rbacRole.delete({ where: { id: roleId } }),
    ]);
  }

  async setRolePermissions(actorId: string, roleId: string, codes: string[]) {
    await this.assertManage(actorId);
    const role = await this.prisma.rbacRole.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException("角色不存在");
    const invalid = codes.filter((c) => !CONTACT_PERMISSION_CODES.includes(c as (typeof CONTACT_PERMISSION_CODES)[number]));
    if (invalid.length) throw new BadRequestException(`未知权限编码：${invalid.join(", ")}`);
    const permissions = await this.prisma.rbacPermission.findMany({ where: { code: { in: codes }, active: true } });
    await this.prisma.$transaction([
      this.prisma.rbacRolePermission.deleteMany({ where: { roleId } }),
      this.prisma.rbacRolePermission.createMany({
        data: permissions.map((p) => ({ roleId, permissionId: p.id, granted: true })),
      }),
      this.prisma.rbacRoleChange.create({
        data: { roleId, action: "permissions", payload: { codes } as Prisma.InputJsonValue, operatorId: actorId },
      }),
    ]);
    return this.getRole(actorId, roleId);
  }

  async listRoleMembers(actorId: string, roleId: string) {
    return (await this.getRole(actorId, roleId)).members;
  }

  async listAllMemberRoles(actorId: string) {
    await this.assertManage(actorId);
    const rows = await this.prisma.rbacMemberRole.findMany({ select: { userId: true, roleId: true } });
    return rows.reduce<Record<string, string[]>>((acc, row) => {
      acc[row.userId] = [...(acc[row.userId] ?? []), row.roleId];
      return acc;
    }, {});
  }

  async getMemberRoles(actorId: string, userId: string) {
    await this.assertManage(actorId);
    const assignments = await this.prisma.rbacMemberRole.findMany({ where: { userId }, select: { roleId: true } });
    return assignments.map((a) => a.roleId);
  }

  async setMemberRoles(actorId: string, userId: string, roleIds: string[]) {
    await this.assertManage(actorId);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, archived: true },
    });
    if (!user || user.archived) throw new NotFoundException("成员不存在");
    const roles = roleIds.length
      ? await this.prisma.rbacRole.findMany({ where: { id: { in: roleIds }, type: "business", active: true } })
      : [];
    if (roles.length !== [...new Set(roleIds)].length) throw new BadRequestException("角色不存在或不是有效业务角色");
    const uniqueIds = [...new Set(roleIds)];
    await this.prisma.$transaction([
      this.prisma.rbacMemberRole.deleteMany({ where: { userId } }),
      this.prisma.rbacMemberRole.createMany({
        data: uniqueIds.map((roleId) => ({ userId, roleId, createdBy: actorId })),
      }),
      ...uniqueIds.map((roleId) =>
        this.prisma.rbacRoleChange.create({ data: { roleId, action: "member_assign", payload: { userId } as Prisma.InputJsonValue, operatorId: actorId } }),
      ),
    ]);
    return uniqueIds;
  }

  private async log(roleId: string, action: string, payload: unknown, operatorId: string) {
    await this.prisma.rbacRoleChange.create({
      data: { roleId, action, payload: payload as Prisma.InputJsonValue, operatorId },
    });
  }
}
