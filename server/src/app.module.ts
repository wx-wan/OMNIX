import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./modules/auth/auth.module";
import { AuthGuard } from "./modules/auth/auth.guard";
import { HealthController } from "./modules/health/health.controller";
import { DashboardModule } from "./modules/dashboard/dashboard.module";
import { CrmModule } from "./modules/crm/crm.module";
import { CustomersModule } from "./modules/customers/customers.module";
import { ProductsModule } from "./modules/products/products.module";
import { ProductCategoryModule } from "./modules/product-category/product-category.module";
import { EngineeringChangeModule } from "./modules/engineering-change/engineering-change.module";
import { UploadModule } from "./modules/upload/upload.module";
import { McpModule } from "./modules/mcp/mcp.module";
import { SettingsModule } from "./modules/settings/settings.module";
import { OauthModule } from "./modules/oauth/oauth.module";
import { QuotationsModule } from "./modules/quotations/quotations.module";
import { QuotationTemplatesModule } from "./modules/quotation-templates/quotation-templates.module";
import { FeesModule } from "./modules/fees/fees.module";
import { DesignOrderModule } from "./modules/design-order/design-order.module";
import { SampleOrderModule } from "./modules/sample-order/sample-order.module";
import { TasksModule } from "./modules/tasks/tasks.module";
import { IssuesModule } from "./modules/issues/issues.module";
import { ProjectsModule } from "./modules/projects/projects.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { RbacModule } from "./modules/rbac/rbac.module";
import { UsersModule } from "./modules/users/users.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    DashboardModule,
    CrmModule,
    UsersModule,
    CustomersModule,
    ProductsModule,
    ProductCategoryModule,
    EngineeringChangeModule,
    UploadModule,
    McpModule,
    SettingsModule,
    OauthModule,
    QuotationsModule,
    QuotationTemplatesModule,
    FeesModule,
    DesignOrderModule,
    SampleOrderModule,
    TasksModule,
    IssuesModule,
    ProjectsModule,
    NotificationsModule,
    RbacModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
})
export class AppModule {}
