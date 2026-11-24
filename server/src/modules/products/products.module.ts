import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { ChatterModule } from "../chatter/chatter.module";
import { ProductsService } from "./products.service";
import { ProductsController } from "./products.controller";
import { ProductMasterService } from "./product-master.service";
import { ProjectProductsService } from "./project-products.service";
import { ProjectProductsController } from "./project-products.controller";
import { MemberGuard } from "../auth/member.guard";

@Module({
  imports: [PrismaModule, ChatterModule],
  controllers: [ProductsController, ProjectProductsController],
  providers: [
    ProductsService,
    ProductMasterService,
    ProjectProductsService,
    MemberGuard,
  ],
  exports: [ProductsService, ProductMasterService, ProjectProductsService],
})
export class ProductsModule {}
