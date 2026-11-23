import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Req,
  Res,
  HttpCode,
  UnauthorizedException,
} from "@nestjs/common";
import { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { PresenceService } from "./presence.service";
import { UsersService } from "../users/users.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly presence: PresenceService,
    private readonly users: UsersService,
  ) {}

  private applyRemember(req: Request, remember: boolean) {
    req.session.cookie.maxAge = remember ? 1000 * 60 * 60 * 24 * 30 : undefined;
  }

  @Post("register")
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    const user = await this.auth.register(dto.email, dto.name, dto.password);
    req.session.userId = user.id;
    this.applyRemember(req, false);
    await this.presence.setStatus(user.id, "online");
    return user;
  }

  @Post("login")
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    const user = await this.auth.validateUser(dto.email, dto.password);
    req.session.userId = user.id;
    this.applyRemember(req, dto.remember === true);
    await this.presence.setStatus(user.id, "online");
    return user;
  }

  @Post("forgot-password")
  @HttpCode(200)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.requestPasswordReset(dto.email);
  }

  @Post("reset-password")
  @HttpCode(200)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.token, dto.newPassword);
    return { ok: true };
  }

  @Post("logout")
  @HttpCode(200)
  async logout(@Req() req: Request, @Res() res: Response) {
    const userId = req.session.userId;
    if (userId) await this.presence.setStatus(userId, "offline");
    req.session.destroy(() => {});
    res.clearCookie("connect.sid");
    return res.json({ ok: true });
  }

  @Get("me")
  async me(@Req() req: Request) {
    const userId = req.session.userId;
    if (!userId) throw new UnauthorizedException("Not authenticated");
    const user = await this.auth.findById(userId);
    if (!user) throw new UnauthorizedException("Not authenticated");
    return user;
  }

  /** 兼容只读端点：工作区成员选择器等仍在用；写操作统一迁移到 /users。 */
  @Get("users")
  listUsers() {
    return this.users.listActive();
  }

  @Patch("me")
  async updateMe(@Body() dto: UpdateProfileDto, @Req() req: Request) {
    const userId = req.session.userId;
    if (!userId) throw new UnauthorizedException("Not authenticated");
    return this.auth.updateProfile(userId, dto);
  }

  @Patch("password")
  @HttpCode(200)
  async changePassword(@Body() dto: ChangePasswordDto, @Req() req: Request) {
    const userId = req.session.userId;
    if (!userId) throw new UnauthorizedException("Not authenticated");
    await this.auth.changePassword(userId, dto.currentPassword, dto.newPassword);
    return { ok: true };
  }
}
