import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "../../prisma/prisma.service";
import { CustomerOperationsService } from "./customer-operations.service";

/** 客户自动回收（2026-11-22 从旧 contacts 模块迁入，目标实体改为 Customer）。 */
@Injectable()
export class CustomerRecycleService {
  private readonly logger = new Logger(CustomerRecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly operations: CustomerOperationsService,
  ) {}

  private periodKey() {
    return new Date().toISOString().slice(0, 10);
  }

  private async jobLog(jobType: "warning" | "recycle", periodKey: string) {
    return this.prisma.recycleJobLog.upsert({
      where: { jobType_periodKey: { jobType, periodKey } },
      create: { id: `${jobType}-${periodKey}`, jobType, periodKey, status: "running" },
      update: { status: "running", startedAt: new Date(), processedCount: 0, failedCount: 0, message: null },
    });
  }

  private async finishJob(jobType: "warning" | "recycle", periodKey: string, processed: number, failed: number, message?: string) {
    await this.prisma.recycleJobLog.update({
      where: { jobType_periodKey: { jobType, periodKey } },
      data: { status: failed ? "failed" : "success", processedCount: processed, failedCount: failed, message, finishedAt: new Date() },
    });
  }

  async runWarning() {
    const period = this.periodKey();
    await this.jobLog("warning", period);
    const global = await this.prisma.customerSetting.findUnique({ where: { key: "global" } });
    if (global && !global.autoRecycleEnabled) {
      await this.finishJob("warning", period, 0, 0, "自动回收已停用");
      return { processed: 0 };
    }
    const warningDays = global?.warningDays ?? 7;
    const now = new Date();
    const from = new Date(now.getTime() + (warningDays - 1) * 86400000);
    const to = new Date(now.getTime() + (warningDays + 1) * 86400000);
    const customers = await this.prisma.customer.findMany({
      where: {
        pool: "private", ownerId: { not: null }, archived: false,
        nextRecycleAt: { gte: from, lte: to },
      },
    });
    let processed = 0;
    let failed = 0;
    for (const customer of customers) {
      try {
        if ((await this.operations.checkProtection(customer.id)).protected) continue;
        if (!customer.ownerId) continue;
        await this.operations.createNotification(
          customer.ownerId, "recycle_warning", "客户即将自动回收",
          `${customer.name} 将在 ${warningDays} 天后回收至公海`,
          "customer", customer.id, `warning:${customer.id}:${customer.nextRecycleAt?.toISOString()}`,
        );
        processed++;
      } catch (error) {
        failed++;
        this.logger.warn(`warning failed ${customer.id}: ${String(error)}`);
      }
    }
    await this.finishJob("warning", period, processed, failed);
    return { processed, failed };
  }

  async runRecycle() {
    const period = this.periodKey();
    await this.jobLog("recycle", period);
    const global = await this.prisma.customerSetting.findUnique({ where: { key: "global" } });
    if (global && !global.autoRecycleEnabled) {
      await this.finishJob("recycle", period, 0, 0, "自动回收已停用");
      return { processed: 0 };
    }
    const now = new Date();
    const customers = await this.prisma.customer.findMany({
      where: { pool: "private", ownerId: { not: null }, archived: false, nextRecycleAt: { lte: now } },
    });
    let processed = 0;
    let failed = 0;
    for (const customer of customers) {
      try {
        if ((await this.operations.checkProtection(customer.id)).protected) continue;
        const updated = await this.prisma.customer.updateMany({
          where: { id: customer.id, pool: "private", ownerId: customer.ownerId, ownerVersion: customer.ownerVersion },
          data: {
            pool: "public", ownerId: null, enteredPrivateAt: null, nextRecycleAt: null,
            lastRecycledAt: now, ownerVersion: { increment: 1 },
          },
        });
        if (updated.count !== 1) continue;
        await this.prisma.customerOwnershipHistory.create({
          data: {
            customerId: customer.id, fromOwnerId: customer.ownerId, toOwnerId: null,
            fromPool: "private", toPool: "public", operationType: "auto_recycle",
            operatorId: null, reason: "到期未跟进且无业务保护",
          },
        });
        if (customer.ownerId) {
          await this.operations.createNotification(customer.ownerId, "contact_recycled", "客户已自动回收", `${customer.name} 已回收至公海`, "customer", customer.id, `recycle:${customer.id}:${customer.nextRecycleAt?.toISOString()}`);
        }
        processed++;
      } catch (error) {
        failed++;
        this.logger.warn(`recycle failed ${customer.id}: ${String(error)}`);
      }
    }
    await this.finishJob("recycle", period, processed, failed);
    return { processed, failed };
  }

  listJobs() {
    return this.prisma.recycleJobLog.findMany({ orderBy: { startedAt: "desc" }, take: 50 });
  }

  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async dailyJobs() {
    await this.runWarning();
    await this.runRecycle();
  }
}
