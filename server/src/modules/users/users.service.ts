import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { RbacService } from "../rbac/rbac.service";
import {
  ASSIGNABLE_ROLES,
  CreateUserDto,
  ListAuditLogsQuery,
  ListUsersQuery,
  UpdateUserDto,
} from "./dto/users.dto";

/** 成员页输出：与登录接口 /auth/me 的 PublicUser 保持字段兼容。 */
export interface MemberUser {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarUrl: string;
  department: string | null;
  position: string | null;
  presence: string;
  isSystem: boolean;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const SUPER_ADMIN_ROLE = "super_admin";
const DEFAULT_AVATAR = "/images/profile/user-1.png";

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbac: RbacService,
  ) {}

  /**
   * RBAC 权限守卫：替换旧的裸 requireAdmin。
   * 管理员/超管默认拥有全部 users.* 权限；业务角色需显式授予对应权限码。
   */
  private async assertPermission(actorId: string, code: string) {
    const access = await this.rbac.getMyAccess(actorId);
    if (access.permissionCodes.includes(code) || access.dataScope === "all") return;
    throw new ForbiddenException(`缺少成员管理权限：${code}`);
  }

  private async actor(actorId: string) {
    const actor = await this.prisma.user.findUnique({ where: { id: actorId } });
    if (!actor || actor.archived) throw new ForbiddenException("无权访问");
    return actor;
  }

  /** 所有写操作留痕：actorName 使用快照，成员被删后日志仍可读。 */
  private async audit(
    actor: { id: string; name: string },
    action: string,
    targetId: string | null,
    targetName: string | null,
    detail?: Prisma.InputJsonValue,
  ) {
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action,
        targetType: "user",
        targetId,
        targetName,
        detail,
      },
    });
  }

  private toMember(row: {
    id: string; email: string; name: string; role: string;
    avatarUrl: string | null; department: string | null; position: string | null;
    presence: string; isSystem: boolean; archived: boolean; archivedAt: Date | null;
    createdAt: Date; updatedAt: Date;
  }): MemberUser {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      avatarUrl: row.avatarUrl || DEFAULT_AVATAR,
      department: row.department,
      position: row.position,
      presence: row.presence,
      isSystem: row.isSystem,
      archived: row.archived,
      archivedAt: row.archivedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /** 成员列表：默认只返回未归档成员；includeArchived 可查看全部（支持恢复）。 */
  async list(query: ListUsersQuery, actorId: string): Promise<MemberUser[]> {
    await this.assertPermission(actorId, "users.view");
    const q = query.q?.trim();
    const rows = await this.prisma.user.findMany({
      where: {
        ...(query.includeArchived ? {} : { archived: false }),
        ...(q ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { department: { contains: q, mode: "insensitive" } },
          ],
        } : {}),
      },
      orderBy: [{ archived: "asc" }, { createdAt: "asc" }],
    });
    return rows.map((row) => this.toMember(row));
  }

  /** 供其它模块与 /auth/users 兼容端点读取真实账号。 */
  async listActive(): Promise<MemberUser[]> {
    const rows = await this.prisma.user.findMany({
      where: { archived: false, password: { not: null }, isSystem: false },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((row) => this.toMember(row));
  }

  async getOne(id: string, actorId: string): Promise<MemberUser> {
    await this.assertPermission(actorId, "users.view");
    const row = await this.prisma.user.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`User ${id} not found`);
    return this.toMember(row);
  }

  /** 新增成员：管理员直接建号，密码 bcrypt 哈希；写入审计日志。 */
  async create(dto: CreateUserDto, actorId: string): Promise<MemberUser> {
    await this.assertPermission(actorId, "users.create");
    const actor = await this.actor(actorId);
    const email = dto.email.trim().toLowerCase();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException("邮箱已被占用");
    const password = await bcrypt.hash(dto.password ?? "123456", 10);
    const row = await this.prisma.user.create({
      data: {
        email,
        name: dto.name.trim(),
        password,
        role: dto.role ?? "user",
        department: dto.department ?? null,
        position: dto.position ?? null,
      },
    });
    await this.audit(actor, "member.create", row.id, row.name, {
      after: { email, name: row.name, role: row.role, department: row.department, position: row.position },
      initialPassword: dto.password ? "custom" : "default",
    } as Prisma.InputJsonValue);
    return this.toMember(row);
  }

  /** 编辑资料：姓名/邮箱/部门/职位/头像/重置密码；与改角色分离。 */
  async update(id: string, dto: UpdateUserDto, actorId: string): Promise<MemberUser> {
    await this.assertPermission(actorId, "users.edit");
    const actor = await this.actor(actorId);
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`User ${id} not found`);
    if (existing.isSystem) throw new ForbiddenException("系统账号不可修改");
    if (existing.role === SUPER_ADMIN_ROLE && actor.role !== SUPER_ADMIN_ROLE) {
      throw new ForbiddenException("超级管理员资料只能由其本人修改");
    }
    const email = dto.email?.trim().toLowerCase();
    if (email && email !== existing.email) {
      const dup = await this.prisma.user.findUnique({ where: { email } });
      if (dup) throw new ConflictException("邮箱已被占用");
    }
    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (email) data.email = email;
    if (dto.department !== undefined) data.department = dto.department;
    if (dto.position !== undefined) data.position = dto.position;
    if (dto.avatarUrl !== undefined) data.avatarUrl = dto.avatarUrl;
    if (dto.password) data.password = await bcrypt.hash(dto.password, 10);
    const row = await this.prisma.user.update({ where: { id }, data });
    const before = {
      name: existing.name, email: existing.email, department: existing.department,
      position: existing.position, avatarUrl: existing.avatarUrl,
    };
    const after = {
      name: row.name, email: row.email, department: row.department,
      position: row.position, avatarUrl: row.avatarUrl,
      ...(dto.password ? { passwordReset: true } : {}),
    };
    await this.audit(actor, "member.update", id, row.name, { before, after } as Prisma.InputJsonValue);
    return this.toMember(row);
  }

  /** 改系统角色：超管角色锁定，接口不接受该值。 */
  async updateRole(id: string, role: string, actorId: string): Promise<MemberUser> {
    await this.assertPermission(actorId, "users.role");
    const actor = await this.actor(actorId);
    if (!ASSIGNABLE_ROLES.includes(role as (typeof ASSIGNABLE_ROLES)[number])) {
      throw new BadRequestException("Invalid role");
    }
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing || existing.isSystem || existing.archived) {
      throw new NotFoundException(`User ${id} not found`);
    }
    if (existing.role === SUPER_ADMIN_ROLE) {
      throw new ForbiddenException("超级管理员角色不可变更");
    }
    const row = await this.prisma.user.update({ where: { id }, data: { role } });
    await this.audit(actor, "member.role", id, row.name, {
      before: existing.role, after: role,
    } as Prisma.InputJsonValue);
    return this.toMember(row);
  }

  /** 归档（软删除）：保留历史引用；超管、系统账号、本人不可归档。 */
  async archive(id: string, actorId: string): Promise<MemberUser> {
    await this.assertPermission(actorId, "users.archive");
    const actor = await this.actor(actorId);
    if (id === actorId) throw new BadRequestException("不能归档自己");
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing || existing.isSystem || existing.archived) {
      throw new NotFoundException(`User ${id} not found`);
    }
    if (existing.role === SUPER_ADMIN_ROLE) {
      throw new ForbiddenException("超级管理员不可归档");
    }
    const row = await this.prisma.user.update({
      where: { id },
      data: { archived: true, archivedAt: new Date(), presence: "offline" },
    });
    await this.audit(actor, "member.archive", id, row.name);
    return this.toMember(row);
  }

  /** 恢复归档成员：清空归档标记，账号立即可重新登录。 */
  async restore(id: string, actorId: string): Promise<MemberUser> {
    await this.assertPermission(actorId, "users.restore");
    const actor = await this.actor(actorId);
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing || !existing.archived) throw new NotFoundException(`Archived user ${id} not found`);
    const row = await this.prisma.user.update({
      where: { id },
      data: { archived: false, archivedAt: null },
    });
    await this.audit(actor, "member.restore", id, row.name);
    return this.toMember(row);
  }

  /** 审计日志：仅授权成员可读，支持按目标 / 动作过滤。 */
  async auditLogs(query: ListAuditLogsQuery, actorId: string) {
    await this.assertPermission(actorId, "users.audit");
    const take = Math.min(Number(query.limit) || 50, 200);
    return this.prisma.auditLog.findMany({
      where: {
        ...(query.targetId ? { targetId: query.targetId } : {}),
        ...(query.action ? { action: query.action } : {}),
      },
      orderBy: { createdAt: "desc" },
      take,
    });
  }
}
