import { Body, Controller, Get, Post, Put } from "@nestjs/common";
import { SettingsService } from "./settings.service";

/**
 * 设置 API。受全局 session 守卫保护（需登录）。
 * 路由：GET/PUT /api/settings/mcp，POST /api/settings/mcp/regenerate
 */
@Controller("settings")
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get("mcp")
  getMcp() {
    return this.settings.getMcpSettings();
  }

  @Put("mcp")
  updateMcp(@Body() body: { enabled?: boolean; token?: string }) {
    return this.settings.updateMcpSettings(body);
  }

  @Post("mcp/regenerate")
  regenerate() {
    return this.settings.regenerateMcpToken();
  }

  @Get("design")
  getDesign() {
    return this.settings.getDesignSettings();
  }

  @Put("design")
  updateDesign(@Body() body: { autoDecompose?: boolean }) {
    return this.settings.updateDesignSettings(body);
  }

  @Get("workspace")
  getWorkspace() {
    return this.settings.getWorkspaceDefaults();
  }

  @Put("workspace")
  updateWorkspace(
    @Body()
    body: {
      defaultItemType?: string;
      defaultAction?: string;
      stages?: {
        key: string;
        en: string;
        zh: string;
        description?: string;
        days: number | null;
        defaultTasks?: { title: string; description?: string; type?: string; action?: string; mandatory?: boolean }[];
        defaultIssues?: { title: string; description?: string; type?: string; action?: string; mandatory?: boolean }[];
      }[];
    }
  ) {
    return this.settings.updateWorkspaceDefaults(body as never);
  }

  @Get("cost")
  getCost() {
    return this.settings.getCostModel();
  }

  @Put("cost")
  updateCost(@Body() body: Record<string, unknown>) {
    return this.settings.updateCostModel(body as never);
  }
}
