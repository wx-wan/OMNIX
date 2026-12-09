import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { isDoneStatus, projectProgressFromItems } from "../projects/project-progress";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";

/** 优先级决定预估工时（小时），也是倒计时总时长；作为创建/改优先级时的服务端兜底。 */
const PRIORITY_ESTIMATE: Record<string, number> = {
  none: 24,
  low: 12,
  medium: 8,
  high: 4,
  urgent: 2,
};

/** 完成态：进入时记录完成时间，退出时清空。 */
const isCompletedStatus = (status: string) => status === "done" || status === "closed";

/** 任务真实入库：PostgreSQL tasks 表，按 projectId 过滤、创建、更新、删除。 */
@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  /** 任一任务变化后，把阶段任务/问题的平均进度同步到项目主档。 */
  private async syncProjectProgress(projectId: string) {
    const [tasks, issues] = await Promise.all([
      this.prisma.task.findMany({
        where: { projectId },
        select: { status: true, progress: true },
      }),
      this.prisma.issue.findMany({
        where: { projectId },
        select: { status: true },
      }),
    ]);
    await this.prisma.project.updateMany({
      where: { id: projectId },
      data: { progress: projectProgressFromItems(tasks, issues) },
    });
  }

  list(projectId?: string) {
    return this.prisma.task.findMany({
      where: projectId ? { projectId } : undefined,
      orderBy: { createdAt: "desc" },
    });
  }

  async create(dto: CreateTaskDto) {
    const priority = dto.priority ?? "medium";
    const estimate =
      dto.estimate === undefined ? PRIORITY_ESTIMATE[priority] ?? 8 : dto.estimate;
    const created = await this.prisma.task.create({
      data: {
        title: dto.title,
        description: dto.description ?? "",
        status: dto.status ?? "todo",
        progress: dto.progress ?? (isDoneStatus(dto.status ?? "todo") ? 100 : 0),
        completedAt: isCompletedStatus(dto.status ?? "todo") ? new Date() : null,
        priority,
        type: dto.type ?? "output",
        action: dto.action ?? "",
        labelIds: dto.labelIds ?? [],
        assigneeId: dto.assigneeId ?? null,
        mandatory: dto.mandatory ?? false,
        // undefined → 到期 = 创建时间 + 预估工时；显式 null → 不赋值（待规划任务用）
        dueDate:
          dto.dueDate === undefined
            ? this.defaultDueDate(estimate)
            : dto.dueDate
              ? new Date(dto.dueDate)
              : null,
        sprintId: dto.sprintId ?? null,
        estimate,
        projectId: dto.projectId,
        parentId: dto.parentId ?? null,
      },
    });
    await this.syncProjectProgress(dto.projectId);
    return created;
  }

  /** 批量标记任务完成（阶段完成时调用；问题模块尚未搭建，后续在此扩展）。 */
  async bulkComplete(ids: string[]) {
    const targets = await this.prisma.task.findMany({
      where: { id: { in: ids } },
      select: { projectId: true },
    });
    // 只补写缺失的完成时间，避免重复批量完成把已有时间覆盖
    await this.prisma.task.updateMany({
      where: { id: { in: ids }, completedAt: null },
      data: { completedAt: new Date() },
    });
    const result = await this.prisma.task.updateMany({
      where: { id: { in: ids } },
      data: { status: "done", progress: 100 },
    });
    await Promise.all(
      [...new Set(targets.map((task) => task.projectId))].map((projectId) =>
        this.syncProjectProgress(projectId)
      )
    );
    return result;
  }

  async update(id: string, dto: UpdateTaskDto) {
    const existing = await this.ensureExists(id);
    // 改优先级且未显式传 estimate 时，按新优先级的默认工时联动
    const estimate =
      dto.estimate !== undefined
        ? dto.estimate
        : dto.priority !== undefined
          ? (PRIORITY_ESTIMATE[dto.priority] ?? null)
          : undefined;
    // 预估变化且未显式传到期时，到期联动为「创建时间 + 新预估」
    const dueDate =
      dto.dueDate !== undefined
        ? dto.dueDate
          ? new Date(dto.dueDate)
          : null
        : estimate !== undefined
          ? new Date(new Date(existing.createdAt).getTime() + (estimate ?? 8) * 3_600_000)
          : undefined;
    const progress =
      dto.progress !== undefined
        ? dto.progress
        : dto.status !== undefined && isDoneStatus(dto.status)
          ? 100
          : undefined;
    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.status !== undefined
          ? { completedAt: isCompletedStatus(dto.status) ? existing.completedAt ?? new Date() : null }
          : {}),
        ...(progress !== undefined ? { progress } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.action !== undefined ? { action: dto.action ?? "" } : {}),
        ...(dto.labelIds !== undefined ? { labelIds: dto.labelIds } : {}),
        ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId ?? null } : {}),
        ...(dueDate !== undefined ? { dueDate } : {}),
        ...(dto.sprintId !== undefined ? { sprintId: dto.sprintId ?? null } : {}),
        ...(estimate !== undefined ? { estimate } : {}),
        ...(dto.parentId !== undefined ? { parentId: dto.parentId ?? null } : {}),
      },
    });
    await this.syncProjectProgress(updated.projectId);
    return updated;
  }

  /** 到期时间 = 当前时间 + 预估工时（estimate 为 null 时回退 8h）。 */
  private defaultDueDate(estimate: number | null) {
    return new Date(Date.now() + (estimate ?? 8) * 60 * 60 * 1000);
  }

  /** 任务关联的联系人 id（Setting KV：task.contact.<id>），用于事项详情表单回填。 */
  private static contactKey(id: string) {
    return `task.contact.${id}`;
  }

  async getContactId(id: string) {
    const row = await this.prisma.setting.findUnique({
      where: { key: TasksService.contactKey(id) },
    });
    return { contactId: row?.value || null };
  }

  /**
   * 绑定事项客户：KV 继续承担表单回填，同时把关联写进项目业务字段
   * （projects.customer_id），让项目详情与客户详情互列关联。
   * 解绑时只在项目仍指向原客户的情况下清除，避免误清手动关联的客户。
   */
  async setContactId(id: string, contactId: string | null) {
    const task = await this.ensureExists(id);
    const key = TasksService.contactKey(id);
    const previous =
      (await this.prisma.setting.findUnique({ where: { key } }))?.value ?? null;
    await this.prisma.$transaction(async (tx) => {
      if (contactId) {
        await tx.setting.upsert({
          where: { key },
          create: { key, value: contactId },
          update: { value: contactId },
        });
        await tx.project.updateMany({
          where: { id: task.projectId },
          data: { customerId: contactId },
        });
      } else {
        await tx.setting.deleteMany({ where: { key } });
        if (previous) {
          await tx.project.updateMany({
            where: { id: task.projectId, customerId: previous },
            data: { customerId: null },
          });
        }
      }
    });
    return { contactId };
  }

  /** 批注已读进度（Setting KV：task.annotation.read.<id>）：按用户记录每个字段标签的已读条数。 */
  private static annotationReadsKey(id: string) {
    return `task.annotation.read.${id}`;
  }

  private parseAnnotationReads(value: string | null | undefined) {
    if (!value) return {} as Record<string, Record<string, number>>;
    try {
      const parsed = JSON.parse(value) as unknown;
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, Record<string, number>>)
        : {};
    } catch {
      return {};
    }
  }

  async getAnnotationReads(id: string, userId?: string) {
    const row = await this.prisma.setting.findUnique({
      where: { key: TasksService.annotationReadsKey(id) },
    });
    const all = this.parseAnnotationReads(row?.value);
    return { reads: (userId ? all[userId] : null) ?? {} };
  }

  async setAnnotationReads(
    id: string,
    userId: string | undefined,
    reads: Record<string, number>,
  ) {
    if (!userId) throw new BadRequestException("缺少当前用户");
    await this.ensureExists(id);
    const key = TasksService.annotationReadsKey(id);
    const row = await this.prisma.setting.findUnique({ where: { key } });
    const all = this.parseAnnotationReads(row?.value);
    const merged = { ...(all[userId] ?? {}) };
    for (const [label, count] of Object.entries(reads)) {
      const parsed = Number(count);
      if (Number.isFinite(parsed)) merged[label] = Math.max(0, Math.trunc(parsed));
    }
    all[userId] = merged;
    await this.prisma.setting.upsert({
      where: { key },
      create: { key, value: JSON.stringify(all) },
      update: { value: JSON.stringify(all) },
    });
    return { reads: merged };
  }

  async remove(id: string) {
    const task = await this.ensureExists(id);
    if (task.mandatory) throw new BadRequestException("必做事项不允许删除");
    if (task.fromDefaults) throw new BadRequestException("首选项默认事项不允许删除");
    await this.prisma.$transaction([
      this.prisma.setting.deleteMany({ where: { key: TasksService.contactKey(id) } }),
      this.prisma.setting.deleteMany({ where: { key: TasksService.annotationReadsKey(id) } }),
      this.prisma.task.delete({ where: { id } }),
    ]);
    await this.syncProjectProgress(task.projectId);
  }

  private async ensureExists(id: string) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException(`Task ${id} not found`);
    return task;
  }
}
