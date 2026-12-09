import { Type } from "class-transformer";
import {
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";

/** 销售订单明细输入：赢单报价行的最小快照。 */
export class SalesOrderLineInput {
  @IsOptional() @IsString() quotationLineId?: string | null;
  @IsString() productName!: string;
  @IsInt() quantity!: number;
  @IsNumber() unitPrice!: number;
  @IsOptional() @IsNumber() amount?: number;
  @IsOptional() @IsInt() position?: number;
}

/** 手工新建销售订单（报价转订单走 POST /quotations/:id/orders）。 */
export class CreateSalesOrderDto {
  @IsString() quotationId!: string;
  @IsOptional() @IsString() number?: string;
  @IsOptional() @IsString() revisionId?: string | null;
  @IsOptional() @IsString() customerId?: string | null;
  @IsOptional() @IsString() projectId?: string | null;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsNumber() amount?: number | null;
  @IsOptional() @IsDateString() orderDate?: string | null;
  @IsOptional() @IsString() ownerId?: string | null;
  @IsOptional() @IsString() createdById?: string | null;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SalesOrderLineInput)
  lines?: SalesOrderLineInput[];
}
