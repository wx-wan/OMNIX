import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";

/** 原子工艺白名单：组合工艺由多个原子项表达，不建立组合码。 */
export const PRODUCT_PROCESS_KEYS = [
  "vinyl", "injection", "drip_glue", "silicone",
] as const;
export const PRODUCT_CUSTOM_MODES = ["deep_custom", "light_custom", "stock"] as const;
export const PRODUCT_SOURCES = ["self", "customer", "supplier", "existing"] as const;
export const PRODUCT_AUDIENCES = ["children", "pet", "accessory", "stationery", "home"] as const;
export const PRODUCT_ACTIVE_STATUSES = ["draft", "enabled", "disabled"] as const;
export const PRODUCT_ATTACHMENT_TYPES = [
  "design", "3d", "2d", "color", "process", "quality", "packaging", "other",
] as const;

/** 需求阶段固定枚举（配合自由文本补充说明）。 */
export const REQUIREMENT_CERTIFICATION_TYPES = [
  "CE", "RoHS", "FCC", "EN71", "ASTM_F963", "OTHER",
] as const;
export const REQUIREMENT_PACKAGING_METHODS = [
  "opp_bag", "color_box", "blister", "display_box", "bulk", "other",
] as const;
export const REQUIREMENT_UNITS = ["pcs", "set", "box"] as const;

/** 产品图片：批量上传（前端先调 /api/upload，再把 url 提交）。 */
export class ProductImageLineDto {
  @IsString()
  url: string;

  @IsOptional()
  @IsString()
  fileName?: string;

  @IsOptional()
  @IsString()
  mime?: string;

  @IsOptional()
  @IsInt()
  size?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

export class BulkProductImagesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductImageLineDto)
  images: ProductImageLineDto[];
}

export class ReorderProductImagesDto {
  @IsArray()
  @IsString({ each: true })
  ids: string[];
}

export class UpdateProductImageDto {
  @IsOptional()
  @IsString()
  url?: string;

  @IsOptional()
  @IsString()
  fileName?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

/** 规格版本：payload 冻结，只允许新增版本 / 切换当前有效版本。 */
export class CreateSpecVersionDto {
  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsString()
  changeNote?: string;

  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;

  /** 是否复制当前有效版本的 payload 作为起点。 */
  @IsOptional()
  @IsBoolean()
  fromCurrent?: boolean;

  /** 新建后是否直接设为当前有效版本。 */
  @IsOptional()
  @IsBoolean()
  setCurrent?: boolean;
}

/** 工艺配置：按原子工艺分块提交。 */
export class ProcessConfigLineDto {
  @IsString()
  processKey: string;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}

export class UpsertProcessConfigsDto {
  @IsOptional()
  @IsString()
  specVersionId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessConfigLineDto)
  items: ProcessConfigLineDto[];
}

/** 包装信息：cbm 由服务端按外箱尺寸计算。 */
export class UpsertProductPackageDto {
  @IsOptional()
  @IsString()
  specVersionId?: string;

  @IsOptional()
  @IsString()
  packagingMethod?: string;

  @IsOptional() @IsNumber() packageLength?: number;
  @IsOptional() @IsNumber() packageWidth?: number;
  @IsOptional() @IsNumber() packageHeight?: number;
  @IsOptional() @IsNumber() packageWeight?: number;
  @IsOptional() @IsInt() cartonQuantity?: number;
  @IsOptional() @IsNumber() cartonLength?: number;
  @IsOptional() @IsNumber() cartonWidth?: number;
  @IsOptional() @IsNumber() cartonHeight?: number;
  @IsOptional() @IsNumber() cartonGrossWeight?: number;
}

export class CreateProductAttachmentDto {
  @IsIn(PRODUCT_ATTACHMENT_TYPES)
  fileType: string;

  @IsString()
  name: string;

  @IsString()
  url: string;

  @IsOptional()
  @IsString()
  version?: string;

  @IsOptional()
  @IsString()
  remark?: string;
}

/** 需求阶段文件：与主档附件共用 8 类 file_type，但挂在 project_product 上。 */
export class RequirementAttachmentLineDto {
  @IsIn(PRODUCT_ATTACHMENT_TYPES)
  fileType: string;

  @IsString()
  name: string;

  @IsString()
  url: string;

  @IsOptional() @IsString() version?: string;
  @IsOptional() @IsString() remark?: string;
}

export class CreateProjectProductAttachmentDto extends RequirementAttachmentLineDto {}

/** 项目产品：可引用已有主档，也可先建需求产品（productId 为空）。 */
export class CreateProjectProductDto {
  @IsString()
  projectId: string;

  @IsOptional()
  @IsString()
  productId?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  customerProductName?: string;

  @IsOptional()
  @IsString()
  customerProductNo?: string;

  @IsOptional()
  @IsString()
  demandImage?: string;

  @IsOptional()
  @IsString()
  specVersionId?: string;

  @IsOptional()
  @IsObject()
  specSnapshot?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  processRequirements?: Record<string, unknown>;

  @IsOptional()
  @IsInt()
  demandQuantity?: number;

  @IsOptional()
  @IsNumber()
  targetPrice?: number;

  @IsOptional()
  @IsDateString()
  deliveryDate?: string;

  @IsOptional()
  @IsString()
  customRequirements?: string;

  @IsOptional()
  @IsString()
  sourceTaskId?: string;

  @IsOptional()
  @IsString()
  sourceIssueId?: string;
}

export class UpdateProjectProductDto {
  @IsOptional() @IsString() productId?: string;
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @IsString() customerProductName?: string;
  @IsOptional() @IsString() customerProductNo?: string;
  @IsOptional() @IsString() demandImage?: string;
  @IsOptional() @IsString() specVersionId?: string;
  @IsOptional() @IsObject() specSnapshot?: Record<string, unknown>;
  @IsOptional() @IsObject() processRequirements?: Record<string, unknown>;
  @IsOptional() @IsInt() demandQuantity?: number;
  @IsOptional() @IsNumber() targetPrice?: number;
  @IsOptional() @IsDateString() deliveryDate?: string;
  @IsOptional() @IsString() customRequirements?: string;
  @IsOptional() @IsIn(["draft", "active", "removed"]) status?: string;
}

/** 任务表单整表提交：只写 project_products，不再写 products 主档。 */
export class TaskProductLineDto {
  @IsOptional() @IsString() id?: string;
  @IsOptional() @IsString() productId?: string;

  /** 需求名称（客户口径），必填。 */
  @IsString() @IsNotEmpty() name: string;
  /** 客户具体要求，可选。 */
  @IsOptional() @IsString() description?: string;

  /** 后端分类树 id（写入 project_products.category_id）。 */
  @IsOptional() @IsString() categoryId?: string;
  /** 旧自由文本分类，保留兼容。 */
  @IsOptional() @IsString() category?: string;

  /** 定制模式（需求阶段可选）。 */
  @IsOptional() @IsIn(PRODUCT_CUSTOM_MODES) customMode?: string;
  /** 引用主档时带入的型号，不在需求阶段手填。 */
  @IsOptional() @IsString() modelNo?: string;
  /** 旧 mode 兼容字段。 */
  @IsOptional() @IsString() mode?: string;

  /** 原子工艺方向（只选方向，不填参数）。 */
  @IsOptional() @IsArray() @IsIn(PRODUCT_PROCESS_KEYS, { each: true }) processes?: string[];
  /** 旧单值工艺兼容字段。 */
  @IsOptional() @IsString() process?: string;

  @IsOptional() @IsIn(PRODUCT_AUDIENCES) audience?: string;
  @IsOptional() @IsIn(REQUIREMENT_UNITS) unit?: string;
  @IsOptional() @IsInt() quantity?: number;
  @IsOptional() @IsNumber() price?: number;
  @IsOptional() @IsString() requirementNo?: string;
  @IsOptional() @IsDateString() deliveryDate?: string;

  /** 需求参考图，复用 POST /upload。 */
  @IsOptional() @IsString() demandImage?: string;

  /** 认证 / 包装：固定枚举 + 自由文本补充。 */
  @IsOptional() @IsIn(REQUIREMENT_CERTIFICATION_TYPES) certificationType?: string;
  @IsOptional() @IsString() certificationNote?: string;
  @IsOptional() @IsIn(REQUIREMENT_PACKAGING_METHODS) packagingMethod?: string;
  @IsOptional() @IsString() packagingNote?: string;

  /** 需求阶段文件，统一进入 project_product_attachments。 */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RequirementAttachmentLineDto)
  attachments?: RequirementAttachmentLineDto[];

  @IsOptional() @IsString() specVersionId?: string;
  @IsOptional() @IsObject() specs?: Record<string, unknown>;
  /** 工艺要求（材质 / 原料颜色 / 硬度等）。 */
  @IsOptional() @IsObject() processRequirements?: Record<string, unknown>;
}

/** 需求表单操作意图：由表单按钮驱动任务状态，用户不再手动改任务状态。 */
export const REQUIREMENT_FORM_INTENTS = [
  "draft",
  "completed",
  "skipped",
  "cancelled",
] as const;

export class SubmitTaskProductsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TaskProductLineDto)
  items: TaskProductLineDto[];

  /** 表单操作：暂存/完成/跳过/取消；缺省按暂存处理，兼容旧调用。 */
  @IsOptional() @IsIn(REQUIREMENT_FORM_INTENTS)
  intent?: (typeof REQUIREMENT_FORM_INTENTS)[number];
}

export class SetActiveStatusDto {
  @IsIn(PRODUCT_ACTIVE_STATUSES)
  activeStatus: string;
}

/** 新建产品主档：只写 V1.0 新字段，不触碰旧 mode/status/sourceType/revision。 */
export class CreateProductMasterDto {
  @IsString() @IsNotEmpty() name: string;
  @IsOptional() @IsString() nameEn?: string;
  @IsOptional() @IsString() modelNo?: string;
  @IsString() @IsNotEmpty() categoryId: string;
  @IsOptional() @IsIn(PRODUCT_CUSTOM_MODES) customMode?: string;
  @IsOptional() @IsIn(PRODUCT_SOURCES) productSource?: string;
  @IsOptional() @IsArray() @IsIn(PRODUCT_PROCESS_KEYS, { each: true }) processes?: string[];
  @IsOptional() @IsIn(PRODUCT_AUDIENCES) audience?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsIn(PRODUCT_ACTIVE_STATUSES) activeStatus?: string;
  @IsOptional() @IsString() ownerId?: string;
  @IsOptional() @IsInt() referenceMoq?: number;
  @IsOptional() @IsInt() referenceLeadTimeDays?: number;
}

/** 编辑产品主档：仅更新传入的新字段；name 补全后自动清除 namePending。 */
export class UpdateProductMasterDto {
  @IsOptional() @IsString() @IsNotEmpty() name?: string;
  @IsOptional() @IsString() nameEn?: string;
  @IsOptional() @IsString() modelNo?: string;
  @IsOptional() @IsString() @IsNotEmpty() categoryId?: string;
  @IsOptional() @IsIn(PRODUCT_CUSTOM_MODES) customMode?: string;
  @IsOptional() @IsIn(PRODUCT_SOURCES) productSource?: string;
  @IsOptional() @IsArray() @IsIn(PRODUCT_PROCESS_KEYS, { each: true }) processes?: string[];
  @IsOptional() @IsIn(PRODUCT_AUDIENCES) audience?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsIn(PRODUCT_ACTIVE_STATUSES) activeStatus?: string;
  @IsOptional() @IsString() ownerId?: string;
  @IsOptional() @IsInt() referenceMoq?: number;
  @IsOptional() @IsInt() referenceLeadTimeDays?: number;
}

export class CopyProductMasterDto {
  @IsOptional() @IsString() @IsNotEmpty() name?: string;
}

/** 项目产品规格快照：项目内改规格不覆盖产品主档。 */
export class CreateProjectProductSpecDto {
  @IsOptional() @IsString() specVersionId?: string;
  @IsObject() payload: Record<string, unknown>;
  @IsOptional() @IsString() note?: string;
}

export class ProjectProductProcessLineDto {
  @IsIn(PRODUCT_PROCESS_KEYS) processKey: string;
  @IsOptional() @IsObject() config?: Record<string, unknown>;
}

export class UpsertProjectProductProcessesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProjectProductProcessLineDto)
  items: ProjectProductProcessLineDto[];
}

/** 项目产品沉淀为全局主档：必须由管理员提供正式产品名称与分类。 */
export class PromoteProjectProductDto extends CreateProductMasterDto {}
