import { IsBoolean, IsIn, IsOptional, IsString, IsNumber, IsEnum, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { Priority } from "@prisma/client";
import { DealLineDto } from "./deal-line.dto";
import { UpdateDealCustomerDto } from "./deal-customer.dto";


/** 商机关联的产品可编辑字段（部分更新）。 */
export class UpdateDealProductDto {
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
  @IsNumber()
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string; // 单位（台 / 个 / 件 …）
}

export class UpdateDealDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  tag?: string;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @IsOptional()
  @IsNumber()
  amount?: number;

  @IsOptional()
  @IsString()
  assignee?: string;

  @IsOptional()
  @IsString()
  meta?: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsIn(["open", "won", "lost", "cancelled"])
  lifecycleStatus?: "open" | "won" | "lost" | "cancelled";

  /** 关联客户 id（Customer.id）；提交上来可切换所属客户。 */
  @IsOptional()
  @IsString()
  customerId?: string;

  /** 兼容旧字段 */
  @IsOptional()
  @IsString()
  contactId?: string;

  @IsOptional()
  @IsString()
  stageId?: string;

  @IsOptional()
  @IsNumber()
  position?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateDealCustomerDto)
  contact?: UpdateDealCustomerDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateDealProductDto)
  product?: UpdateDealProductDto;

  /** 订单明细（产品需求）：整张表随商机保存；空 productId 的产品行会在产品库新建。 */
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => DealLineDto)
  lines?: DealLineDto[];

  /** 价格是否含税：true=单价含税（倒算税额），false=单价不含税（税额另计）。 */
  @IsOptional()
  @IsBoolean()
  priceIncludeTax?: boolean;
}
