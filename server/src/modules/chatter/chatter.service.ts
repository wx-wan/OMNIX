import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { Prisma, type ChatterMessage } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { existsSync, mkdirSync } from "fs";
import { writeFile } from "fs/promises";
import { join } from "path";
import { randomUUID } from "crypto";

/** 讨论区附件落盘目录（与上传模块共用 /uploads，由 main.ts 静态托管为 /uploads/xxx）。 */
const CHATTER_UPLOAD_DIR = join(process.cwd(), "uploads");

/**
 * 通用 Chatter 服务：从原业务模块抽出的讨论区能力，
 * 供 products / engineering-change 等模块复用；旧链路删除后独立承载，
 * resModel 缺省为 project。
 */
@Injectable()
export class ChatterService {
  constructor(private readonly prisma: PrismaService) {}

  // 系统机器人（ominXBot）缓存：负责把操作历史写入各单据 Chatter
  private botId?: string;
  private botName = "ominXBot";
  private botAvatar?: string | null;

  private async getBot(): Promise<{ id?: string; name: string; avatarUrl?: string | null }> {
    if (this.botId === undefined) {
      // 锚定 bot 账号（bot@omnix.dev），避免与同为 isSystem 的 Accio work 等代理用户冲突
      const bot = await this.prisma.user.findUnique({ where: { email: "bot@omnix.dev" } });
      this.botId = bot?.id;
      this.botName = bot?.name ?? "ominXBot";
      this.botAvatar = bot?.avatarUrl ?? null;
    }
    return { id: this.botId, name: this.botName, avatarUrl: this.botAvatar };
  }

  /** 以系统机器人身份记录一条操作历史（写入 Chatter）。 */
  async recordEvent(resId: string, body: string, resModel = "project"): Promise<void> {
    const bot = await this.getBot();
    await this.prisma.chatterMessage.create({
      data: {
        resModel,
        resId,
        authorId: bot.id ?? null,
        authorName: bot.name,
        authorIsBot: true,
        authorAvatar: bot.avatarUrl ?? null,
        body,
      },
    });
  }

  /**
   * 以系统机器人身份，往讨论区同步发一条「带附件的存档消息」（如导出报价单 xlsx）。
   * 客户端传 base64，服务端落盘到 /uploads 并写入 ChatterMessage（authorIsBot=true）。
   */
  async postArchiveFile(
    resId: string,
    attachmentName: string,
    attachmentData: string,
    resModel = "project",
  ): Promise<ChatterMessage> {
    const name = (attachmentName ?? "").trim();
    if (!name) throw new BadRequestException("attachmentName 必填");
    if (!attachmentData || typeof attachmentData !== "string")
      throw new BadRequestException("attachmentData 必填");

    const b64 = attachmentData.includes(",")
      ? attachmentData.slice(attachmentData.indexOf(",") + 1)
      : attachmentData;
    const buf = Buffer.from(b64, "base64");
    if (!buf.length || buf.length > 25 * 1024 * 1024)
      throw new BadRequestException("附件内容非法或过大");
    if (buf[0] !== 0x50 || buf[1] !== 0x4b)
      throw new BadRequestException("附件不是有效的 Excel 文件");

    const safeBase = name.replace(/[\/\\]/g, "_").replace(/^\.+/, "").slice(0, 80) || "archive";
    const ext = /\.xlsx?$/i.test(safeBase) ? "" : ".xlsx";
    const fileName = `${randomUUID()}${ext ? ext : ""}`;
    if (!existsSync(CHATTER_UPLOAD_DIR)) mkdirSync(CHATTER_UPLOAD_DIR, { recursive: true });
    await writeFile(join(CHATTER_UPLOAD_DIR, fileName), buf);

    const bot = await this.getBot();
    return this.prisma.chatterMessage.create({
      data: {
        resModel,
        resId,
        authorId: bot.id ?? null,
        authorName: bot.name,
        authorIsBot: true,
        authorAvatar: bot.avatarUrl ?? null,
        body: `报价单「${name}」已导出并存档`,
        attachmentName: name,
        attachmentUrl: `/uploads/${fileName}`,
      },
    });
  }

  /** 解析操作者名字（用于把创建者/修改人写进操作记录）。无操作者时回退「用户」。 */
  async getActorName(actorId?: string): Promise<string> {
    if (!actorId) return "用户";
    const u = await this.prisma.user.findUnique({ where: { id: actorId } });
    return u?.name ?? "用户";
  }

  private formatTs(d: Date): string {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  /** Chatter 操作/讨论记录：分页取消息流（机器人操作历史 + 人工评论）。 */
  async listChatter(
    resId: string,
    opts?: { limit?: number; before?: string },
    resModel = "project",
  ) {
    const limit = Math.min(Math.max(opts?.limit ?? 30, 1), 100);
    const where: Prisma.ChatterMessageWhereInput = { resModel, resId };
    let rows: ChatterMessage[];
    if (opts?.before) {
      rows = await this.prisma.chatterMessage.findMany({
        where: { ...where, createdAt: { lt: new Date(opts.before) } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      });
    } else {
      rows = await this.prisma.chatterMessage.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      });
    }
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit).reverse();
    return { messages: page.map((m) => this.toChatterDto(m)), hasMore };
  }

  private toChatterDto(m: ChatterMessage) {
    return {
      id: m.id,
      author: m.authorName,
      initials: m.authorIsBot ? "🤖" : m.authorName.slice(0, 1).toUpperCase(),
      body: m.body,
      timestamp: this.formatTs(m.createdAt),
      isBot: m.authorIsBot,
      isRecall: m.isRecall,
      authorId: m.authorId,
      authorAvatar: m.authorAvatar ?? null,
      createdAt: m.createdAt.toISOString(),
      attachments: m.attachmentName
        ? [{ name: m.attachmentName, url: m.attachmentUrl ?? "" }]
        : [],
    };
  }

  /** 人工发布一条 Chatter 评论（区别于机器人操作记录）。authorId 为空时按匿名处理。 */
  async addComment(resId: string, body: string, authorId?: string, resModel = "project") {
    let authorName = "用户";
    let authorAvatar: string | null = null;
    if (authorId) {
      const u = await this.prisma.user.findUnique({ where: { id: authorId } });
      if (u) {
        authorName = u.name;
        authorAvatar = u.avatarUrl ?? null;
      }
    }
    const msg = await this.prisma.chatterMessage.create({
      data: {
        resModel,
        resId,
        authorId: authorId ?? null,
        authorName,
        authorAvatar,
        authorIsBot: false,
        body,
      },
    });
    return {
      id: msg.id,
      author: msg.authorName,
      initials: msg.authorName.slice(0, 1).toUpperCase(),
      body: msg.body,
      timestamp: this.formatTs(msg.createdAt),
      isBot: msg.authorIsBot,
      isRecall: msg.isRecall,
      authorId: msg.authorId,
      createdAt: msg.createdAt.toISOString(),
    };
  }

  /** 撤回一条 Chatter 消息：仅本人发送、且距发送不超过 3 分钟可撤回。 */
  async deleteChatter(resId: string, msgId: string, actorId?: string, resModel = "project") {
    const msg = await this.prisma.chatterMessage.findFirst({
      where: { id: msgId, resModel, resId },
    });
    if (!msg) throw new NotFoundException("消息不存在");
    if (!actorId || msg.authorId !== actorId) {
      throw new ForbiddenException("只能撤回自己发送的消息");
    }
    if (Date.now() - msg.createdAt.getTime() > 3 * 60 * 1000) {
      throw new ForbiddenException("只能撤回 3 分钟内的消息");
    }
    await this.prisma.chatterMessage.update({
      where: { id: msgId },
      data: {
        isRecall: true,
        body: `${msg.authorName} 撤回了一条信息`,
      },
    });
    return { ok: true };
  }
}
