import { Type } from "class-transformer";
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";

/** 「产品需求梳理」任务表单中的一条产品需求。 */
export class ProductRequirementLineDto {
  @IsOptional()
  @IsString()
  id?: string; // 已落库的产品 id（编辑时回填）

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  mode?: string;

  @IsOptional()
  @IsString()
  process?: string;

  @IsOptional()
  @IsString()
  audience?: string;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsInt()
  quantity?: number;

  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsString()
  requirementNo?: string;

  @IsOptional()
  @IsString()
  specs?: string; // 兼容旧字段；实际规格数据以 processRequirements / specs 为准

  @IsOptional()
  @IsObject()
  processRequirements?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  processes?: string[];

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  customMode?: string;

  @IsOptional()
  @IsString()
  demandImage?: string;

  @IsOptional()
  @IsString()
  packagingMethod?: string;

  @IsOptional()
  @IsString()
  packagingNote?: string;

  @IsOptional()
  @IsArray()
  attachments?: Record<string, unknown>[];
}

/** 任务表单整表提交：一任务可产多条产品。 */
export class CreateTaskProductsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductRequirementLineDto)
  items: ProductRequirementLineDto[];

  @IsOptional()
  @IsIn(["draft", "completed", "skipped", "cancelled"])
  intent?: string;
}
