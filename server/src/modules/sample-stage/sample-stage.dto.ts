import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export const SAMPLE_SOURCES = ["internal", "outsourced"] as const;
export const SAMPLE_TYPES = [
  "new_development",
  "pre_production_confirmation",
  "lab_test",
  "mold_seed",
  "3d_hand_painted",
  "other",
] as const;
export const DESIGN_WORK_TYPES = ["design", "3d", "mold"] as const;
export const DESIGN_DEVELOPMENT_TARGETS = ["3d_sample", "mold_seed_sample"] as const;
export const SAMPLE_ORDER_MODES = ["sampling", "shipping"] as const;
export const BUSINESS_CONFIRM_RESULTS = ["passed", "revision", "rejected"] as const;

export class SampleRequestContextDto {
  @IsOptional() @IsString() projectId?: string;
  @IsString() projectProductId: string;
  @IsOptional() @IsString() sourceTaskId?: string;
}

export class CreateSampleRequestDto extends SampleRequestContextDto {
  @IsOptional() @IsIn(SAMPLE_SOURCES) source?: string;
  @IsOptional() @IsString() sampleType?: string;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsDateString() requiredCompletion?: string;
  @IsOptional() @IsObject() details?: Record<string, unknown>;
  @IsOptional() @IsString() status?: string;
}

export class UpdateSampleRequestDto {
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() projectProductId?: string;
  @IsOptional() @IsString() sourceTaskId?: string;
  @IsOptional() @IsIn(SAMPLE_SOURCES) source?: string;
  @IsOptional() @IsString() sampleType?: string;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsDateString() requiredCompletion?: string;
  @IsOptional() @IsObject() details?: Record<string, unknown>;
  @IsOptional() @IsString() status?: string;
}

export class DesignOrderContextDto {
  @IsOptional() @IsString() projectId?: string;
  @IsString() projectProductId: string;
  @IsOptional() @IsString() sourceTaskId?: string;
  @IsOptional() @IsString() productName?: string;
}

export class CreateDesignOrderDto extends DesignOrderContextDto {
  @IsOptional() @IsIn(DESIGN_WORK_TYPES) workType?: string;
  @IsOptional() @IsIn(DESIGN_DEVELOPMENT_TARGETS) developmentTarget?: string;
  @IsOptional() @IsString() taskCategory?: string;
  @IsOptional() @IsString() deliverables?: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsObject() details?: Record<string, unknown>;
  @IsOptional() @IsString() status?: string;
}

export class UpdateDesignOrderDto {
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() projectProductId?: string;
  @IsOptional() @IsString() sourceTaskId?: string;
  @IsOptional() @IsString() productName?: string;
  @IsOptional() @IsIn(DESIGN_WORK_TYPES) workType?: string;
  @IsOptional() @IsIn(DESIGN_DEVELOPMENT_TARGETS) developmentTarget?: string;
  @IsOptional() @IsString() taskCategory?: string;
  @IsOptional() @IsString() deliverables?: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsObject() details?: Record<string, unknown>;
  @IsOptional() @IsString() status?: string;
}

/** 设计确认：确认上一个设计单的成果，并登记交付与业务确认信息。 */
export class DesignConfirmationContextDto {
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() projectProductId?: string;
  @IsOptional() @IsString() sourceTaskId?: string;
  /** 被确认的设计单；不传则取同项目产品最近一张设计单。 */
  @IsOptional() @IsString() designOrderId?: string;
}

export class CreateDesignConfirmationDto extends DesignConfirmationContextDto {
  @IsOptional() @IsBoolean() contentConfirmed?: boolean;
  @IsOptional() @IsArray() designFiles?: unknown[];
  @IsOptional() @IsArray() designDrafts?: unknown[];
  @IsOptional() @IsIn(BUSINESS_CONFIRM_RESULTS) businessConfirmResult?: string;
  @IsOptional() @IsString() businessConfirmRemark?: string;
  @IsOptional() @IsString() delayReason?: string;
  @IsOptional() @IsString() remark?: string;
}

export class UpdateDesignConfirmationDto {
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() projectProductId?: string;
  @IsOptional() @IsString() sourceTaskId?: string;
  @IsOptional() @IsString() designOrderId?: string;
  @IsOptional() @IsBoolean() contentConfirmed?: boolean;
  @IsOptional() @IsArray() designFiles?: unknown[];
  @IsOptional() @IsArray() designDrafts?: unknown[];
  @IsOptional() @IsIn(BUSINESS_CONFIRM_RESULTS) businessConfirmResult?: string;
  @IsOptional() @IsString() businessConfirmRemark?: string;
  @IsOptional() @IsString() delayReason?: string;
  @IsOptional() @IsString() remark?: string;
}

export class SampleOrderContextDto {  @IsOptional() @IsString() projectId?: string;
  @IsString() projectProductId: string;
  @IsOptional() @IsString() sourceTaskId?: string;
}

export class CreateSampleOrderDto extends SampleOrderContextDto {
  @IsOptional() @IsIn(SAMPLE_ORDER_MODES) mode?: string;
  @IsOptional() @IsString() sampleType?: string;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsDateString() requiredCompletion?: string;
  @IsOptional() @IsString() trackingNo?: string;
  @IsOptional() @IsString() recipient?: string;
  @IsOptional() @IsObject() details?: Record<string, unknown>;
  @IsOptional() @IsString() status?: string;
}

export class UpdateSampleOrderDto {
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() projectProductId?: string;
  @IsOptional() @IsString() sourceTaskId?: string;
  @IsOptional() @IsIn(SAMPLE_ORDER_MODES) mode?: string;
  @IsOptional() @IsString() sampleType?: string;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsDateString() requiredCompletion?: string;
  @IsOptional() @IsString() trackingNo?: string;
  @IsOptional() @IsString() recipient?: string;
  @IsOptional() @IsObject() details?: Record<string, unknown>;
  @IsOptional() @IsString() status?: string;
}
