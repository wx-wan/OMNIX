import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { ProductsService } from "./products.service";
import { ProductMasterService } from "./product-master.service";
import { MemberGuard } from "../auth/member.guard";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { TransitionProductDto } from "./dto/transition-product.dto";
import { ReplaceBomDto } from "./dto/bom.dto";
import {
  BulkProductImagesDto,
  CopyProductMasterDto,
  CreateProductAttachmentDto,
  CreateProductMasterDto,
  CreateSpecVersionDto,
  ReorderProductImagesDto,
  SetActiveStatusDto,
  UpdateProductImageDto,
  UpdateProductMasterDto,
  UpsertProcessConfigsDto,
  UpsertProductPackageDto,
} from "./dto/product-master.dto";

@Controller("products")
export class ProductsController {
  constructor(
    private readonly svc: ProductsService,
    private readonly master: ProductMasterService,
  ) {}

  private actor(req: Request) {
    return (req.session as { userId?: string } | undefined)?.userId;
  }

  @Get()
  list(
    @Query("includeArchived") includeArchived?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("projectId") projectId?: string,
    @Query("sourceTaskId") sourceTaskId?: string,
    @Query("stageKey") stageKey?: string,
    @Query("artifactKind") artifactKind?: string,
    @Query("q") q?: string,
  ) {
    return this.svc.list(
      includeArchived === "true",
      page != null ? Number(page) : undefined,
      pageSize != null ? Number(pageSize) : undefined,
      { projectId, sourceTaskId, stageKey, artifactKind, q },
    );
  }

  // ── 产品主档 V1.0（新增端点；旧 16 条 API 行为保持不变） ──────────────
  @Get("master")
  listMaster(
    @Query("q") q?: string,
    @Query("categoryId") categoryId?: string,
    @Query("customMode") customMode?: string,
    @Query("processes") processes?: string | string[],
    @Query("audience") audience?: string,
    @Query("activeStatus") activeStatus?: string,
    @Query("ownerId") ownerId?: string,
    @Query("includeArchived") includeArchived?: string,
  ) {
    const raw = Array.isArray(processes) ? processes : processes?.split(",");
    return this.master.listMaster({
      q,
      categoryId,
      customMode,
      processes: raw?.map((s) => s.trim()).filter(Boolean),
      audience,
      activeStatus,
      ownerId,
      includeArchived: includeArchived === "true",
    });
  }

  @Post("master")
  @UseGuards(MemberGuard)
  createMaster(@Body() dto: CreateProductMasterDto, @Req() req: Request) {
    return this.master.createMaster(dto, this.actor(req));
  }

  @Get(":id/master")
  getMaster(@Param("id") id: string) {
    return this.master.getMaster(id);
  }

  @Patch(":id/master")
  @UseGuards(MemberGuard)
  updateMaster(
    @Param("id") id: string,
    @Body() dto: UpdateProductMasterDto,
    @Req() req: Request,
  ) {
    return this.master.updateMaster(id, dto, this.actor(req));
  }

  @Patch(":id/active-status")
  @UseGuards(MemberGuard)
  setActiveStatus(
    @Param("id") id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.master.setActiveStatus(id, dto, this.actor(req));
  }

  @Post(":id/copy")
  @UseGuards(MemberGuard)
  copyMaster(
    @Param("id") id: string,
    @Body() dto: CopyProductMasterDto,
    @Req() req: Request,
  ) {
    return this.master.copyMaster(id, dto, this.actor(req));
  }

  @Get(":id/projects")
  listProductProjects(@Param("id") id: string) {
    return this.master.listProductProjects(id);
  }

  // 产品图片
  @Get(":id/images")
  listImages(@Param("id") id: string) {
    return this.master.listImages(id);
  }

  @Post(":id/images/bulk")
  @UseGuards(MemberGuard)
  addImages(
    @Param("id") id: string,
    @Body() dto: BulkProductImagesDto,
    @Req() req: Request,
  ) {
    return this.master.addImages(id, dto, this.actor(req));
  }

  @Put(":id/images/reorder")
  @UseGuards(MemberGuard)
  reorderImages(@Param("id") id: string, @Body() dto: ReorderProductImagesDto) {
    return this.master.reorderImages(id, dto);
  }

  @Post(":id/images/:imageId/primary")
  @UseGuards(MemberGuard)
  setPrimaryImage(
    @Param("id") id: string,
    @Param("imageId") imageId: string,
  ) {
    return this.master.setPrimaryImage(id, imageId);
  }

  @Patch(":id/images/:imageId")
  @UseGuards(MemberGuard)
  updateImage(
    @Param("id") id: string,
    @Param("imageId") imageId: string,
    @Body() dto: UpdateProductImageDto,
  ) {
    return this.master.updateImage(id, imageId, dto);
  }

  @Delete(":id/images/:imageId")
  @UseGuards(MemberGuard)
  deleteImage(@Param("id") id: string, @Param("imageId") imageId: string) {
    return this.master.deleteImage(id, imageId);
  }

  // 规格版本
  @Get(":id/spec-versions")
  listSpecVersions(@Param("id") id: string) {
    return this.master.listSpecVersions(id);
  }

  @Get(":id/spec-versions/diff")
  diffSpecVersions(
    @Param("id") id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    if (!from || !to) throw new BadRequestException("from / to are required");
    return this.master.diffSpecVersions(id, from, to);
  }

  @Post(":id/spec-versions")
  @UseGuards(MemberGuard)
  createSpecVersion(
    @Param("id") id: string,
    @Body() dto: CreateSpecVersionDto,
    @Req() req: Request,
  ) {
    return this.master.createSpecVersion(id, dto, this.actor(req));
  }

  @Patch(":id/spec-versions/:versionId/current")
  @UseGuards(MemberGuard)
  setCurrentSpecVersion(
    @Param("id") id: string,
    @Param("versionId") versionId: string,
  ) {
    return this.master.setCurrentSpecVersion(id, versionId);
  }

  // 工艺配置 / 包装 / 文件资料
  @Get(":id/process-configs")
  listProcessConfigs(@Param("id") id: string) {
    return this.master.listProcessConfigs(id);
  }

  @Put(":id/process-configs")
  @UseGuards(MemberGuard)
  upsertProcessConfigs(
    @Param("id") id: string,
    @Body() dto: UpsertProcessConfigsDto,
  ) {
    return this.master.upsertProcessConfigs(id, dto);
  }

  @Get(":id/package")
  getPackage(@Param("id") id: string) {
    return this.master.getPackage(id);
  }

  @Put(":id/package")
  @UseGuards(MemberGuard)
  upsertPackage(@Param("id") id: string, @Body() dto: UpsertProductPackageDto) {
    return this.master.upsertPackage(id, dto);
  }

  @Get(":id/attachments")
  listAttachments(@Param("id") id: string) {
    return this.master.listAttachments(id);
  }

  @Post(":id/attachments")
  @UseGuards(MemberGuard)
  addAttachment(
    @Param("id") id: string,
    @Body() dto: CreateProductAttachmentDto,
    @Req() req: Request,
  ) {
    return this.master.addAttachment(id, dto, this.actor(req));
  }

  @Delete(":id/attachments/:attachmentId")
  @UseGuards(MemberGuard)
  deleteAttachment(
    @Param("id") id: string,
    @Param("attachmentId") attachmentId: string,
  ) {
    return this.master.deleteAttachment(id, attachmentId);
  }

  // ── 旧 API ─────────────────────────────────────────────────────────────
  @Get(":id")
  getOne(@Param("id") id: string) {
    return this.svc.getOne(id);
  }

  /** 阶段产物清单（设计 / 打样 / BOM 等逐期落库的快照）。 */
  @Get(":id/artifacts")
  getArtifacts(@Param("id") id: string) {
    return this.svc.getArtifacts(id);
  }

  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.svc.create(dto);
  }

  /** 更新产品基础字段 / 图纸等（不含状态流转与 BOM，见各自端点）。 */
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateProductDto) {
    return this.svc.update(id, dto);
  }

  /** 生命周期状态流转（有限状态机）。 */
  @Patch(":id/status")
  transition(
    @Param("id") id: string,
    @Body() dto: TransitionProductDto,
    @Req() req: Request,
  ) {
    const actorId = (req.session as { userId?: string } | undefined)?.userId;
    return this.svc.transition(id, dto.status, actorId);
  }

  /** 基于当前版本升版，生成新版本（新记录，同 partNo，revision+1）。 */
  @Post(":id/revisions")
  createRevision(@Param("id") id: string, @Req() req: Request) {
    const actorId = (req.session as { userId?: string } | undefined)?.userId;
    return this.svc.createRevision(id, actorId);
  }

  @Get(":id/revisions")
  getRevisions(@Param("id") id: string) {
    return this.svc.getRevisions(id);
  }

  @Get(":id/bom")
  getBom(@Param("id") id: string) {
    return this.svc.getBom(id);
  }

  /** 整体替换某产品的 BOM（父件 → 子件清单）。 */
  @Put(":id/bom")
  replaceBom(
    @Param("id") id: string,
    @Body() dto: ReplaceBomDto,
    @Req() req: Request,
  ) {
    const actorId = (req.session as { userId?: string } | undefined)?.userId;
    return this.svc.replaceBom(
      id,
      dto.items.map((i) => ({
        childProductId: i.childProductId,
        quantity: i.quantity,
        position: i.position,
        note: i.note,
      })),
      actorId,
    );
  }

  /** 反查：该产品被哪些产品（装配）使用。 */
  @Get(":id/where-used")
  getWhereUsed(@Param("id") id: string) {
    return this.svc.getWhereUsed(id);
  }

  /** 产品审计 / 讨论流（复用 Chatter，resModel=product）。 */
  @Get(":id/chatter")
  getChatter(
    @Param("id") id: string,
    @Query("limit") limit?: string,
    @Query("before") before?: string,
  ) {
    return this.svc.listChatter(id, {
      limit: limit ? Number(limit) : undefined,
      before,
    });
  }

  @Post(":id/chatter")
  addChatter(
    @Param("id") id: string,
    @Body() body: { text?: string },
    @Req() req: Request,
  ) {
    const text = (body.text ?? "").trim();
    if (!text) throw new Error("text required");
    const userId = (req.session as { userId?: string } | undefined)?.userId;
    return this.svc.addChatter(id, text, userId);
  }

  @Delete(":id/chatter/:msgId")
  deleteChatter(
    @Param("id") id: string,
    @Param("msgId") msgId: string,
    @Req() req: Request,
  ) {
    const userId = (req.session as { userId?: string } | undefined)?.userId;
    return this.svc.deleteChatter(id, msgId, userId);
  }

  /** 归档 / 取消归档：存在关联产物的产品改用归档隐藏。 */
  @Patch(":id/archive")
  archive(@Param("id") id: string, @Body() body: { archived: boolean }) {
    return this.svc.archive(id, body?.archived ?? true);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.svc.remove(id);
  }
}
