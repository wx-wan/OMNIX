import {
  IsOptional,
  IsString,
  IsNumber,
  IsInt,
  IsBoolean,
} from "class-validator";

// 产品更新：状态流转走 /products/:id/status，不接受直接改 status。
export class UpdateProductDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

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
  category?: string;

  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsNumber()
  costPrice?: number;

  @IsOptional()
  @IsNumber()
  tax?: number;

  @IsOptional()
  @IsString()
  image?: string;

  @IsOptional()
  @IsInt()
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsString()
  partNo?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  specs?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  isRequirement?: boolean;

  @IsOptional()
  drawings?: { name: string; url: string }[];

  // —— 二期：项目任务溯源 ——
  @IsOptional()
  @IsString()
  requirementNo?: string;

  @IsOptional()
  @IsString()
  stageKey?: string;

  @IsOptional()
  @IsString()
  artifactKind?: string;
}
