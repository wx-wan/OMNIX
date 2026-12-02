import {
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
export const SAMPLE_ORDER_MODES = ["sampling", "shipping"] as const;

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
}

export class CreateDesignOrderDto extends DesignOrderContextDto {
  @IsOptional() @IsIn(DESIGN_WORK_TYPES) workType?: string;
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
  @IsOptional() @IsIn(DESIGN_WORK_TYPES) workType?: string;
  @IsOptional() @IsString() taskCategory?: string;
  @IsOptional() @IsString() deliverables?: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsObject() details?: Record<string, unknown>;
  @IsOptional() @IsString() status?: string;
}

export class SampleOrderContextDto {
  @IsOptional() @IsString() projectId?: string;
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
