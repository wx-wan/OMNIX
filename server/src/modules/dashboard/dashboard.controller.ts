import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

interface Stat {
  key: string;
  value: string;
  delta: string;
  up: boolean;
}

@Controller("dashboard")
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("stats")
  async stats(): Promise<Stat[]> {
    const total = await this.prisma.user.count({
      where: { archived: false, isSystem: false, password: { not: null } },
    });
    return [
      { key: "dashboard.totalUsers", value: String(total), delta: "+12.5%", up: true },
      { key: "dashboard.activeSessions", value: "342", delta: "+4.1%", up: false },
      { key: "dashboard.revenue", value: "¥ 89,200", delta: "-2.3%", up: false },
      { key: "dashboard.orders", value: "1,932", delta: "+8.7%", up: true },
    ];
  }
}
