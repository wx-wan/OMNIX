import { Type } from "class-transformer";
import {
  IsArray,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from "class-validator";

export class ExpenseAttachmentDto {
  @IsOptional() @IsString() id?: string;
  @IsString() url!: string;
  @IsOptional() @IsString() thumbnailUrl?: string | null;
  @IsOptional() @IsString() filename?: string | null;
  @IsOptional() @IsString() name?: string | null;
}

export class CreateExpenseDto {
  @IsOptional() @IsString() type?: string;
  @IsOptional() @IsIn(["pending", "paid", "cancelled"]) status?: string;
  @IsOptional() @IsString() customerId?: string | null;
  @IsOptional() @IsString() projectId?: string | null;
  @IsOptional() @IsString() sourceTaskId?: string | null;
  @IsOptional() @IsString() paymentMethod?: string | null;
  @IsOptional() @IsString() transactionNo?: string | null;
  @IsOptional() @IsString() payerName?: string | null;
  @IsOptional() @IsString() payerBank?: string | null;
  @IsOptional() @IsString() payerAccount?: string | null;
  @IsOptional() @Matches(/^[A-Z]{3}$/) currencyCode?: string;
  @IsOptional() @IsString() fundAccount?: string | null;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) remittanceAmount?: number | null;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) receivedAmount?: number | null;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ExpenseAttachmentDto)
  attachments?: ExpenseAttachmentDto[] | null;
  @IsOptional() @IsString() linkType?: string | null;
  @IsOptional() @IsString() linkId?: string | null;
  @IsOptional() @IsDateString() receivedAt?: string | null;
  @IsOptional() @IsDateString() dueDate?: string | null;
  @IsOptional() @IsString() description?: string | null;
}
