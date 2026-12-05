import { Type } from "class-transformer";
import {
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";

/** 报价单明细行输入：核算阶段按部件拆解的一行。 */
export class QuotationLineInput {
  @IsOptional() @IsString() projectProductId?: string | null;
  @IsOptional() @IsInt() position?: number;
  @IsOptional() @IsString() componentNo?: string | null;
  @IsString() name!: string;
  @IsOptional() @IsString() mode?: string;
  @IsOptional() @IsString() material?: string | null;
  @IsOptional() @IsString() color?: string | null;
  @IsOptional() @IsString() hardness?: string | null;
  @IsOptional() @IsString() shore?: string | null;
  @IsOptional() @IsNumber() weight?: number | null;
  @IsOptional() @IsObject() process?: Record<string, unknown> | null;
  @IsOptional() @IsInt() unitQuantity?: number;
  @IsOptional() @IsNumber() unitCost?: number | null;
  @IsOptional() @IsNumber() unitPrice?: number | null;
  @IsOptional() @IsObject() calc?: Record<string, unknown> | null;
  @IsOptional() @IsString() note?: string | null;
}

/** 整表替换报价单明细行。 */
export class ReplaceQuotationLinesDto {
  @ValidateNested({ each: true })
  @Type(() => QuotationLineInput)
  lines!: QuotationLineInput[];
}
