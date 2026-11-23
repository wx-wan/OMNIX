import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  Max,
} from "class-validator";
import { Type } from "class-transformer";

export class CustomerActivityDto {
  @IsString()
  activityType!: string;

  @IsString()
  content!: string;

  @IsOptional()
  @IsBoolean()
  isEffectiveFollowup?: boolean;

  @IsOptional()
  @IsString()
  happenedAt?: string;

  @IsOptional()
  @IsString()
  contactPersonId?: string;
}

export class CustomerSettingDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  recycleDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  warningDays?: number;

  @IsOptional()
  @IsBoolean()
  autoRecycleEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  protectDeal?: boolean;

  @IsOptional()
  @IsBoolean()
  protectSample?: boolean;

  @IsOptional()
  @IsBoolean()
  protectOrder?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  privateLimit?: number | null;
}

export class ClaimDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

export class TransferDto {
  @IsString()
  toUserId!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class AssignDto {
  @IsString()
  ownerId!: string;

  @IsString()
  reason!: string;

  @IsOptional()
  @IsString()
  overrideReason?: string;
}

export class SetPoolDto {
  @IsIn(["public", "private"])
  pool!: "public" | "private";
}
