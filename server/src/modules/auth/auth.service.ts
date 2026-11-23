import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from "@nestjs/common";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../../prisma/prisma.service";

/** 可登录成员可选的角色（不含 super_admin，防止通过接口提权）。 */
export const ASSIGNABLE_ROLES = ["admin", "user", "viewer"];

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarUrl: string;
  createdAt: string;
  department: string | null;
  position: string | null;
  presence: string;
}

/**
 * 认证服务：只负责注册 / 登录 / 会话身份 / 个人资料与密码。
 * 成员的新增、编辑、改角色、归档恢复、审计日志统一收敛到 UsersService（/users）。
 */
@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(email: string, name: string, password: string): Promise<PublicUser> {
    const normalized = email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (existing) throw new ConflictException("Email already registered");
    const user = await this.prisma.user.create({
      data: { email: normalized, name, role: "user", password: await bcrypt.hash(password, 10) },
    });
    return this.toPublic(user);
  }

  async validateUser(email: string, password: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user || !user.password || user.archived || user.isSystem) {
      throw new UnauthorizedException("Invalid credentials");
    }
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) throw new UnauthorizedException("Invalid credentials");
    return this.toPublic(user);
  }

  async findById(id: string): Promise<PublicUser | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || user.archived) return null;
    return this.toPublic(user);
  }

  async updateProfile(id: string, patch: { name?: string; avatarUrl?: string }): Promise<PublicUser> {
    const user = await this.prisma.user.update({ where: { id }, data: patch });
    return this.toPublic(user);
  }

  async changePassword(id: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || !user.password) throw new UnauthorizedException("Invalid credentials");
    const ok = await bcrypt.compare(currentPassword, user.password);
    if (!ok) throw new UnauthorizedException("Invalid credentials");
    await this.prisma.user.update({
      where: { id },
      data: { password: await bcrypt.hash(newPassword, 10) },
    });
  }

  /** 忘记密码：生成一次性重置码写入 Setting KV（15 分钟有效）。 */
  async requestPasswordReset(email: string): Promise<{ token: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user || !user.password || user.isSystem || user.archived) {
      throw new BadRequestException("该邮箱没有注册账号");
    }
    const token = randomBytes(16).toString("hex");
    const value = JSON.stringify({ email: user.email, expiresAt: Date.now() + 15 * 60 * 1000 });
    await this.prisma.setting.upsert({
      where: { key: `auth.reset.${token}` },
      update: { value },
      create: { key: `auth.reset.${token}`, value },
    });
    return { token };
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const key = `auth.reset.${token}`;
    const row = await this.prisma.setting.findUnique({ where: { key } });
    if (!row) throw new BadRequestException("重置码无效或已使用");
    const { email, expiresAt } = JSON.parse(row.value) as { email: string; expiresAt: number };
    if (Date.now() > expiresAt) {
      await this.prisma.setting.delete({ where: { key } });
      throw new BadRequestException("重置码已过期，请重新获取");
    }
    const user = await this.prisma.user.findFirst({
      where: { email, isSystem: false, archived: false, password: { not: null } },
    });
    if (!user) throw new BadRequestException("重置码无效");
    await this.prisma.user.update({
      where: { id: user.id },
      data: { password: await bcrypt.hash(newPassword, 10) },
    });
    await this.prisma.setting.delete({ where: { key } });
  }

  private toPublic(user: {
    id: string; email: string; name: string; role: string;
    avatarUrl: string | null; createdAt: Date;
    department: string | null; position: string | null; presence: string;
  }): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatarUrl: user.avatarUrl || "/images/profile/user-1.png",
      createdAt: user.createdAt.toISOString(),
      department: user.department,
      position: user.position,
      presence: user.presence,
    };
  }
}
