import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { UsersModule } from "../users/users.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { PresenceController } from "./presence.controller";
import { PresenceService } from "./presence.service";

@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [AuthController, PresenceController],
  providers: [AuthService, PresenceService],
  exports: [AuthService, PresenceService],
})
export class AuthModule {}
