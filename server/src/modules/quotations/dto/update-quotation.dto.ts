import { Type } from "class-transformer";
import {
  IsArray,
  IsDateString,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";
import { QuotationLineInput } from "./quotation-line.dto";

export class UpdateQuotationDto {
  @IsOptional() @IsString() customerId?: string | null;
  @IsOptional() @IsString() projectId?: string | null;
  @IsOptional() @IsObject() calculation?: Record<string, unknown>;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => QuotationLineInput) lines?: QuotationLineInput[];
  @IsOptional() @IsString() templateId?: string | null;
  @IsOptional() @IsObject() documentJson?: Record<string, unknown> | null;
  @IsOptional() @IsNumber() amount?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() tradeTerms?: string;
  @IsOptional() @IsString() paymentTerms?: string;
  @IsOptional() @IsString() shippingAddress?: string;
  @IsOptional() @IsDateString() validUntil?: string;
  @IsOptional() @IsDateString() deliveryDate?: string;
}
