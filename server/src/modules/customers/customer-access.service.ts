import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { RbacService } from "../rbac/rbac.service";

/**
 * 客户模块权限与数据范围（2026-11-22 从旧 contacts 模块迁入）。
 * 客户视图按 ownerId / pool 过滤，不再有 isCompany / type 维度。
 */
@Injectable()
export class CustomerAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbac: RbacService,
  ) {}

  private async permission(actorId: string) {
    const access = await this.rbac.getMyAccess(actorId);
    const codes = new Set(access.permissionCodes);
    return {
      canViewAll: access.dataScope === "all" && codes.has("contacts.view"),
      canViewPublic: codes.has("contacts.pool.view"),
      canViewOwn: codes.has("contacts.view"),
      canEditAll: access.dataScope === "all" && codes.has("contacts.edit"),
      canEditOwn: codes.has("contacts.edit"),
      codes,
    };
  }

  /** 列表 where：all=全部；own_public=本人私海 + 公海；own=仅本人私海。 */
  async scopeWhere(actorId: string, view: "all" | "mine" | "public" = "all"): Promise<Prisma.CustomerWhereInput> {
    const p = await this.permission(actorId);
    const base: Prisma.CustomerWhereInput = { archived: false };
    if (p.canViewAll) return view === "public" ? { ...base, pool: "public" } : base;
    const parts: Prisma.CustomerWhereInput[] = [];
    if (p.canViewOwn) parts.push({ ownerId: actorId });
    if (p.canViewPublic) parts.push({ pool: "public" });
    if (!parts.length) throw new ForbiddenException("无权查看客户");
    if (view === "public") return { ...base, pool: "public" };
    if (view === "mine") return { ...base, ownerId: actorId };
    return { ...base, OR: parts };
  }

  private async findCustomer(customerId: string) {
    const c = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, name: true, ownerId: true, pool: true, archived: true, ownerVersion: true },
    });
    if (!c) throw new NotFoundException(`Customer ${customerId} not found`);
    return c;
  }

  async assertRead(actorId: string, customerId: string) {
    const c = await this.findCustomer(customerId);
    const p = await this.permission(actorId);
    if (p.canViewAll || c.ownerId === actorId || (p.canViewPublic && c.pool === "public")) return c;
    throw new ForbiddenException("无权访问该客户");
  }

  async assertWrite(actorId: string, customerId: string) {
    const c = await this.findCustomer(customerId);
    const p = await this.permission(actorId);
    if (p.canEditAll || (p.canEditOwn && c.ownerId === actorId) || (p.codes.has("contacts.assign") && c.pool === "public")) return c;
    throw new ForbiddenException("无权修改该客户");
  }

  async assertPermission(actorId: string, code: string): Promise<void> {
    const p = await this.permission(actorId);
    if (!p.codes.has(code) && !p.canViewAll) {
      throw new ForbiddenException(`缺少客户模块权限：${code}`);
    }
  }
}
