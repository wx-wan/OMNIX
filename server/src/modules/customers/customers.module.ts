import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { MemberGuard } from "../auth/member.guard";
import { RbacModule } from "../rbac/rbac.module";
import { CustomersController } from "./customers.controller";
import { CustomersService } from "./customers.service";
import { CustomerAccessService } from "./customer-access.service";
import { CustomerOperationsService } from "./customer-operations.service";
import { CustomerRecycleService } from "./customer-recycle.service";

@Module({
  imports: [PrismaModule, RbacModule],
  controllers: [CustomersController],
  providers: [
    CustomersService,
    CustomerAccessService,
    CustomerOperationsService,
    CustomerRecycleService,
    MemberGuard,
  ],
  exports: [CustomersService, CustomerOperationsService],
})
export class CustomersModule {}
