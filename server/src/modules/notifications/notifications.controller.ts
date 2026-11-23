import { Controller, Get, Patch, Param, Query, Req } from "@nestjs/common";
import { Request } from "express";
import { NotificationsService } from "./notifications.service";

@Controller("notifications")
export class NotificationsController {
  constructor(private readonly svc: NotificationsService) {}

  private actor(req: Request) {
    return (req.session as { userId?: string }).userId!;
  }

  @Get()
  list(@Req() req: Request, @Query("limit") limit?: string) {
    return this.svc.list(this.actor(req), limit ? Number(limit) : 50);
  }

  @Patch(":id/read")
  markRead(@Req() req: Request, @Param("id") id: string) {
    return this.svc.markRead(this.actor(req), id);
  }

  @Patch("read-all")
  markAllRead(@Req() req: Request) {
    return this.svc.markAllRead(this.actor(req));
  }
}
