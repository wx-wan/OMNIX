import {
  IsDateString,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from "class-validator";

export class CreateQuotationDto {
  @IsOptional() @IsString() customerId?: string | null;
  @IsOptional() @IsString() projectId?: string | null;
  @IsOptional() @IsObject() calculation?: Record<string, unknown>;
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
