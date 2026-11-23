import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

/**
 * 商机内联客户画像（2026-11-22 重构：落库 Customer 表，替代旧 CreateContactDto）。
 * 字段名与 MCP create_lead 工具的 contact 对象保持兼容。
 */
export class DealCustomerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsOptional() @IsString() @MaxLength(60)
  customerType?: string;

  @IsOptional() @IsString() @MaxLength(60)
  source?: string;

  /** 旧契约字段：公司名文本。若为个人名 + 公司名，会作为客户名优先使用。 */
  @IsOptional() @IsString() @MaxLength(120)
  company?: string;

  @IsOptional() @IsEmail() @MaxLength(120)
  email?: string;

  @IsOptional() @IsString() @MaxLength(40)
  phone?: string;

  @IsOptional() @IsString() @MaxLength(60)
  country?: string;

  @IsOptional() @IsString() @MaxLength(200)
  website?: string;

  @IsOptional() @IsString() @MaxLength(60)
  industry?: string;

  @IsOptional() @IsString() @MaxLength(60)
  stage?: string;

  @IsOptional() @IsString() @MaxLength(40)
  landline?: string;

  /** 兼容旧 isCompany 字段（Customer 无此概念，仅忽略）。 */
  @IsOptional()
  isCompany?: boolean;

  /** 兼容旧 parentId 字段（Customer 无自关联，仅忽略）。 */
  @IsOptional() @IsString()
  parentId?: string;
}

/** 编辑商机时客户的部分更新字段。 */
export class UpdateDealCustomerDto {
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(60) customerType?: string;
  @IsOptional() @IsString() @MaxLength(120) company?: string;
  @IsOptional() @IsString() @MaxLength(120) email?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(60) country?: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}
