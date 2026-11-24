import { Type } from "class-transformer";
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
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
  specs?: Record<string, unknown>; // 认证 / 包装 / 交付等结构化要求
}

/** 任务表单整表提交：一任务可产多条产品。 */
export class CreateTaskProductsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductRequirementLineDto)
  items: ProductRequirementLineDto[];
}
