import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CustomerAccessService } from "./customer-access.service";
import {
  AssignDto,
  CustomerActivityDto,
  CustomerSettingDto,
  TransferDto,
} from "./dto/customer-operations.dto";

const DEFAULT_SETTINGS = {
  recycleDays: 30,
  warningDays: 7,
  autoRecycleEnabled: true,
  protectDeal: true,
  protectSample: true,
  protectOrder: true,
  privateLimit: null as number | null,
};

/**
 * 客户归属流转 / 跟进 / 历史 / 回收配置（2026-11-22 从旧 contacts 模块迁入）。
 * 目标实体为 Customer；负责人为 User。物理表名保留，字段语义已切换。
 */
@Injectable()
export class CustomerOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CustomerAccessService,
  ) {}

  async assertConfigure(actorId: string) {
    await this.access.assertPermission(actorId, "contacts.config.manage");
  }

  private async settingsForUser(userId: string) {
    const global = await this.prisma.customerSetting.findUnique({ where: { key: "global" } });
    const personal = await this.prisma.customerSetting.findUnique({ where: { key: `user:${userId}` } });
    return {
      ...DEFAULT_SETTINGS,
      ...(global ?? {}),
      ...(personal ?? {}),
      recycleDays: personal?.recycleDays ?? global?.recycleDays ?? DEFAULT_SETTINGS.recycleDays,
      warningDays: personal?.warningDays ?? global?.warningDays ?? DEFAULT_SETTINGS.warningDays,
      privateLimit: personal?.privateLimit ?? global?.privateLimit ?? DEFAULT_SETTINGS.privateLimit,
    };
  }

  async getSettings(actorId: string) {
    await this.access.assertPermission(actorId, "contacts.view");
    const global = await this.prisma.customerSetting.findUnique({ where: { key: "global" } });
    const members = await this.prisma.customerSetting.findMany({ where: { scope: "user" } });
    const users = await this.prisma.user.findMany({
      where: { archived: false, isSystem: false, password: { not: null } },
      select: { id: true, name: true, email: true, department: true },
      orderBy: { createdAt: "asc" },
    });
    return { global: { ...DEFAULT_SETTINGS, ...(global ?? {}) }, members, users };
  }

  async updateGlobalSettings(actorId: string, dto: CustomerSettingDto) {
    await this.access.assertPermission(actorId, "contacts.config.manage");
    const data: Prisma.CustomerSettingUncheckedUpdateInput = {
      ...dto, key: "global", scope: "global", updatedBy: actorId, userId: null,
    };
    return this.prisma.customerSetting.upsert({
      where: { key: "global" },
      create: { id: "cs-global", ...data } as Prisma.CustomerSettingUncheckedCreateInput,
      update: data,
    });
  }

  async updateMemberSettings(actorId: string, userId: string, dto: CustomerSettingDto) {
    await this.access.assertPermission(actorId, "contacts.config.manage");
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target || target.isSystem || target.archived) throw new NotFoundException("成员不存在");
    const data: Prisma.CustomerSettingUncheckedUpdateInput = {
      ...dto, key: `user:${userId}`, scope: "user", userId, updatedBy: actorId,
    };
    return this.prisma.customerSetting.upsert({
      where: { key: `user:${userId}` },
      create: { id: `cs-${userId}`, ...data } as Prisma.CustomerSettingUncheckedCreateInput,
      update: data,
    });
  }

  private async privateCount(userId: string) {
    return this.prisma.customer.count({
      where: { pool: "private", ownerId: userId, archived: false },
    });
  }

  private async history(data: {
    customerId: string; fromOwnerId?: string | null; toOwnerId?: string | null;
    fromPool?: string | null; toPool?: string | null; operationType: string;
    operatorId: string | null; reason?: string;
  }) {
    await this.prisma.customerOwnershipHistory.create({ data });
  }

  async claim(actorId: string, customerId: string) {
    await this.access.assertPermission(actorId, "contacts.pool.claim");
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer || customer.archived) throw new NotFoundException("客户不存在");
    if (customer.pool !== "public") throw new ConflictException("该客户已被领取");
    const settings = await this.settingsForUser(actorId);
    if (settings.privateLimit != null) {
      await this.prisma.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`customer-quota:${actorId}`}))`;
      if ((await this.privateCount(actorId)) >= settings.privateLimit) {
        throw new BadRequestException(`私海数量已达上限 ${settings.privateLimit}`);
      }
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.customer.updateMany({
        where: { id: customerId, pool: "public", ownerId: null, ownerVersion: customer.ownerVersion },
        data: {
          pool: "private", ownerId: actorId, enteredPrivateAt: new Date(),
          lastEffectiveFollowupAt: null, nextRecycleAt: null, ownerVersion: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw new ConflictException("领取失败，客户状态已变化");
      await tx.customerOwnershipHistory.create({
        data: {
          customerId, fromOwnerId: null, toOwnerId: actorId, fromPool: "public", toPool: "private",
          operationType: "claim", operatorId: actorId,
        },
      });
      await this.createNotification(actorId, "customer_claimed", "客户领取成功", customer.name, "customer", customerId, `claim:${customerId}:${Date.now()}`);
      return tx.customer.findUniqueOrThrow({ where: { id: customerId } });
    });
  }

  async release(actorId: string, customerId: string, reason?: string) {
    const current = await this.access.assertWrite(actorId, customerId);
    await this.access.assertPermission(actorId, "contacts.pool.release");
    if (current.pool !== "private") throw new BadRequestException("仅私海客户可释放");
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.customer.updateMany({
        where: { id: customerId, pool: "private", ownerId: actorId, ownerVersion: current.ownerVersion },
        data: { pool: "public", ownerId: null, enteredPrivateAt: null, nextRecycleAt: null, lastRecycledAt: new Date(), ownerVersion: { increment: 1 } },
      });
      if (updated.count === 0) {
        await tx.customer.update({
          where: { id: customerId },
          data: { pool: "public", ownerId: null, enteredPrivateAt: null, nextRecycleAt: null, lastRecycledAt: new Date(), ownerVersion: { increment: 1 } },
        });
      }
      await tx.customerOwnershipHistory.create({
        data: { customerId, fromOwnerId: actorId, toOwnerId: null, fromPool: "private", toPool: "public", operationType: "release", operatorId: actorId, reason },
      });
      return tx.customer.findUniqueOrThrow({ where: { id: customerId } });
    });
  }

  async transfer(actorId: string, customerId: string, dto: TransferDto) {
    const current = await this.access.assertWrite(actorId, customerId);
    await this.access.assertPermission(actorId, "contacts.transfer");
    const target = await this.prisma.user.findUnique({ where: { id: dto.toUserId } });
    if (!target || target.archived || target.isSystem) throw new BadRequestException("目标成员不存在");
    return this.prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id: customerId },
        data: { ownerId: dto.toUserId, pool: "private", enteredPrivateAt: new Date(), nextRecycleAt: null, ownerVersion: { increment: 1 } },
      });
      await tx.customerOwnershipHistory.create({
        data: { customerId, fromOwnerId: current.ownerId, toOwnerId: dto.toUserId, fromPool: current.pool, toPool: "private", operationType: "transfer", operatorId: actorId, reason: dto.reason },
      });
      const name = (await tx.customer.findUniqueOrThrow({ where: { id: customerId } })).name;
      await this.createNotification(dto.toUserId, "customer_transferred", "客户转交给你", name, "customer", customerId, `transfer:${customerId}:${Date.now()}`);
      return tx.customer.findUniqueOrThrow({ where: { id: customerId } });
    });
  }

  async assign(actorId: string, customerId: string, dto: AssignDto) {
    await this.access.assertPermission(actorId, "contacts.assign");
    if (!dto.reason?.trim()) throw new BadRequestException("管理员分配必须填写原因");
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    const target = await this.prisma.user.findUnique({ where: { id: dto.ownerId } });
    if (!customer || customer.archived) throw new NotFoundException("客户不存在");
    if (!target || target.archived || target.isSystem) throw new BadRequestException("负责人必须是系统用户");
    const settings = await this.settingsForUser(dto.ownerId);
    if (settings.privateLimit != null && (await this.privateCount(dto.ownerId)) >= settings.privateLimit && !dto.overrideReason?.trim()) {
      throw new BadRequestException("目标成员私海已满；管理员超限分配必须填写 overrideReason");
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id: customerId },
        data: { ownerId: dto.ownerId, pool: "private", enteredPrivateAt: new Date(), nextRecycleAt: null, ownerVersion: { increment: 1 } },
      });
      await tx.customerOwnershipHistory.create({
        data: { customerId, fromOwnerId: customer.ownerId, toOwnerId: dto.ownerId, fromPool: customer.pool, toPool: "private", operationType: "assign", operatorId: actorId, reason: dto.overrideReason ? `${dto.reason} | 超限原因:${dto.overrideReason}` : dto.reason },
      });
      await this.createNotification(dto.ownerId, "customer_assigned", "客户分配给你", customer.name, "customer", customerId, `assign:${customerId}:${Date.now()}`);
      return tx.customer.findUniqueOrThrow({ where: { id: customerId } });
    });
  }

  async addActivity(actorId: string, customerId: string, dto: CustomerActivityDto) {
    await this.access.assertWrite(actorId, customerId);
    await this.access.assertPermission(actorId, "contacts.activity.create");
    const effective = dto.isEffectiveFollowup ?? false;
    const happenedAt = dto.happenedAt ? new Date(dto.happenedAt) : new Date();
    const settings = await this.settingsForUser(actorId);
    return this.prisma.$transaction(async (tx) => {
      const activity = await tx.customerActivity.create({
        data: {
          customerId, contactPersonId: dto.contactPersonId, operatorId: actorId,
          activityType: dto.activityType, content: dto.content,
          isEffectiveFollowup: effective, happenedAt,
        },
      });
      if (effective) {
        await tx.customer.update({
          where: { id: customerId },
          data: {
            lastEffectiveFollowupAt: happenedAt,
            nextRecycleAt: new Date(happenedAt.getTime() + settings.recycleDays * 86400000),
          },
        });
      }
      return activity;
    });
  }

  async listActivities(actorId: string, customerId: string) {
    await this.access.assertRead(actorId, customerId);
    return this.prisma.customerActivity.findMany({ where: { customerId }, orderBy: { happenedAt: "desc" } });
  }

  async listHistory(actorId: string, customerId: string) {
    await this.access.assertRead(actorId, customerId);
    await this.access.assertPermission(actorId, "contacts.history.view");
    return this.prisma.customerOwnershipHistory.findMany({ where: { customerId }, orderBy: { createdAt: "desc" } });
  }

  async checkProtection(customerId: string) {
    const global = await this.prisma.customerSetting.findUnique({ where: { key: "global" } });
    const reasons: string[] = [];
    if (global?.protectDeal !== false) {
      const deals = await this.prisma.deal.findMany({
        where: { customerId, lifecycleStatus: "open" },
        select: { id: true, title: true },
      });
      if (deals.length) reasons.push(`未关闭商机 ${deals.length} 条：${deals.map((d) => d.title).join("、")}`);
    }
    return { protected: reasons.length > 0, reasons };
  }

  async createNotification(userId: string, type: string, title: string, body: string, entityType?: string, entityId?: string, dedupeKey?: string) {
    try {
      return await this.prisma.notification.create({ data: { userId, type, title, body, entityType, entityId, dedupeKey } });
    } catch {
      return null;
    }
  }
}
