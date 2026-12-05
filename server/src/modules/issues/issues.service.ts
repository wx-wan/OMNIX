import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { projectProgressFromItems } from "../projects/project-progress";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";

@Injectable()
export class IssuesService {
  constructor(private readonly prisma: PrismaService) {}

  /** 问题变化后同步项目进度；问题按完成态计 0/100。 */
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

  list(projectId?: string, sprintId?: string) {
    return this.prisma.issue.findMany({
      where: {
        ...(projectId ? { projectId } : {}),
        ...(sprintId ? { sprintId } : {}),
      },
      orderBy: { number: "asc" },
    });
  }

  /** reporterId 只取自创建时的登录会话，避免前端伪造创建人。 */
  async create(dto: CreateIssueDto, reporterId?: string | null) {
    const created = await this.prisma.issue.create({
      data: {
        title: dto.title,
        description: dto.description ?? "",
        status: dto.status ?? "backlog",
        priority: dto.priority ?? "medium",
        severity: dto.severity ?? "minor",
        type: dto.type ?? "output",
        action: dto.action ?? "",
        assigneeId: dto.assigneeId ?? null,
        mandatory: dto.mandatory ?? false,
        reporterId: reporterId ?? null,
        sprintId: dto.sprintId ?? null,
        number: dto.number,
        projectId: dto.projectId,
      },
    });
    await this.syncProjectProgress(dto.projectId);
    return created;
  }

  async update(id: string, dto: UpdateIssueDto) {
    await this.ensureExists(id);
    const updated = await this.prisma.issue.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.action !== undefined ? { action: dto.action ?? "" } : {}),
        ...(dto.severity !== undefined ? { severity: dto.severity } : {}),
        ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId } : {}),
        ...(dto.reporterId !== undefined ? { reporterId: dto.reporterId } : {}),
        ...(dto.sprintId !== undefined ? { sprintId: dto.sprintId ?? null } : {}),
      },
    });
    await this.syncProjectProgress(updated.projectId);
    return updated;
  }

  async bulkComplete(ids: string[]) {
    const targets = await this.prisma.issue.findMany({
      where: { id: { in: ids } },
      select: { projectId: true },
    });
    const result = await this.prisma.issue.updateMany({
      where: { id: { in: ids } },
      data: { status: "done" },
    });
    await Promise.all(
      [...new Set(targets.map((issue) => issue.projectId))].map((projectId) =>
        this.syncProjectProgress(projectId)
      )
    );
    return result;
  }

  async remove(id: string) {
    const issue = await this.ensureExists(id);
    if (issue.mandatory) throw new BadRequestException("必做事项不允许删除");
    if (issue.fromDefaults) throw new BadRequestException("首选项默认事项不允许删除");
    await this.prisma.issue.delete({ where: { id } });
    await this.syncProjectProgress(issue.projectId);
  }

  private async ensureExists(id: string) {
    const issue = await this.prisma.issue.findUnique({ where: { id } });
    if (!issue) throw new NotFoundException(`Issue ${id} not found`);
    return issue;
  }
}
