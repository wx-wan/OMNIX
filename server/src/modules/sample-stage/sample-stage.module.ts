import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { SampleStageController } from "./sample-stage.controller";
import { SampleStageService } from "./sample-stage.service";

@Module({
  imports: [PrismaModule],
  controllers: [SampleStageController],
  providers: [SampleStageService],
})
export class SampleStageModule {}
