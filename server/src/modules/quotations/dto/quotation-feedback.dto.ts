import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";

/** 报价反馈评估输入：布尔标记 + 审批字段。 */
export class QuotationEvaluationInput {
  @IsOptional() @IsBoolean() needReprice?: boolean;
  @IsOptional() @IsBoolean() needEngineering?: boolean;
  @IsOptional() @IsBoolean() needResample?: boolean;
  @IsOptional() @IsBoolean() adjustMaterial?: boolean;
  @IsOptional() @IsBoolean() adjustProcess?: boolean;
  @IsOptional() @IsBoolean() adjustPackage?: boolean;
  @IsOptional() @IsBoolean() specialPrice?: boolean;
  @IsOptional() @IsString() preliminaryReason?: string | null;
  @IsOptional() @IsString() businessAnalysis?: string | null;
  @IsOptional() @IsString() supervisorOpinion?: string | null;
  @IsOptional() @IsString() approvalStatus?: string;
  @IsOptional() @IsString() approverId?: string | null;
  @IsOptional() @IsDateString() approvedAt?: string | null;
  @IsOptional() @IsNumber() grossMargin?: number | null;
}

/** 报价反馈明细输入：一条对应一行报价。 */
export class QuotationFeedbackLineInput {
  @IsOptional() @IsString() quotationLineId?: string | null;
  @IsString() productName!: string;
  @IsOptional() @IsString() priceFeedback?: string | null;
  @IsOptional() @IsString() productFeedback?: string | null;
  @IsOptional() @IsString() moqFeedback?: string | null;
  @IsOptional() @IsString() deliveryFeedback?: string | null;
  @IsOptional() @IsString() packagingFeedback?: string | null;
  @IsOptional() @IsNumber() targetPrice?: number | null;
  @IsOptional() @IsInt() targetQuantity?: number | null;
  @IsOptional() @IsString() modificationRequirement?: string | null;
  @IsOptional() @IsString() finalResult?: string | null;
  @IsOptional() @IsInt() finalQuantity?: number | null;
  @IsOptional() @IsNumber() finalPrice?: number | null;
  @IsOptional() @IsString() lossReason?: string | null;
  @IsOptional() @IsString() competitor?: string | null;
  @IsOptional() @IsString() note?: string | null;
}

/** 新建一轮报价反馈。draft 缺省为 true（草稿不写回报价主表）。 */
export class CreateQuotationFeedbackDto {
  @IsOptional() @IsBoolean() draft?: boolean;
  @IsOptional() @IsString() sourceTaskId?: string | null;
  @IsString() status!: string;
  @IsString() result!: string;
  @IsOptional() @IsDateString() feedbackTime?: string | null;
  @IsOptional() @IsString() competition?: string | null;
  @IsOptional() @IsString() customerFeedback?: string | null;
  @IsOptional() @IsDateString() nextFollowUpAt?: string | null;
  @IsOptional() @IsString() ownerId?: string | null;
  @IsOptional() @IsString() createdById?: string | null;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => QuotationEvaluationInput)
  evaluation?: QuotationEvaluationInput;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => QuotationFeedbackLineInput)
  lines?: QuotationFeedbackLineInput[];
}

/** 草稿更新（可选接口）：只改反馈自身字段，不改轮次与主表状态。 */
export class UpdateQuotationFeedbackDto {
  @IsOptional() @IsBoolean() draft?: boolean;
  @IsOptional() @IsString() sourceTaskId?: string | null;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() result?: string;
  @IsOptional() @IsDateString() feedbackTime?: string | null;
  @IsOptional() @IsString() competition?: string | null;
  @IsOptional() @IsString() customerFeedback?: string | null;
  @IsOptional() @IsDateString() nextFollowUpAt?: string | null;
  @IsOptional() @IsString() ownerId?: string | null;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => QuotationEvaluationInput)
  evaluation?: QuotationEvaluationInput;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => QuotationFeedbackLineInput)
  lines?: QuotationFeedbackLineInput[];
}
