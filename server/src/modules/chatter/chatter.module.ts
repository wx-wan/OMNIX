import { Module } from "@nestjs/common";
import { ChatterService } from "./chatter.service";

@Module({
  providers: [ChatterService],
  exports: [ChatterService],
})
export class ChatterModule {}
