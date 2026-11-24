import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { ProductCategoryService } from "./product-category.service";
import { ProductCategoryController } from "./product-category.controller";
import { MemberGuard } from "../auth/member.guard";

@Module({
  imports: [PrismaModule],
  controllers: [ProductCategoryController],
  providers: [ProductCategoryService, MemberGuard],
  exports: [ProductCategoryService],
})
export class ProductCategoryModule {}
