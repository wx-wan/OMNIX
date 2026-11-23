import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

// 项目更新：全部可选，未传字段保持不变
export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  cover?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  priority?: string;

  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  memberIds?: string[];

  @IsOptional()
  @IsString()
  leadId?: string | null;

  @IsOptional()
  @IsInt()
  progress?: number;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @IsOptional()
  @IsString()
  teamId?: string | null;

  /** 关联 / 解除关联客户；传 null 表示解除。 */
  @IsOptional()
  @IsString()
  customerId?: string | null;

  @IsOptional()
  @IsString()
  stage?: string;

  @IsOptional()
  @IsString()
  no?: string;

  /** 开始日期（项目创建日期），ISO 字符串。 */
  @IsOptional()
  @IsDateString()
  createdAt?: string;

  /**
   * 阶段日程：{ [stageKey]: { estimatedStart?, estimatedEnd?, completedAt? } }。
   * estimatedStart/estimatedEnd = 用户填写的预估起止；completedAt = 点击完成阶段的实际完成时间。
   */
  @IsOptional()
  @IsObject()
  stageSchedule?: Record<string, Record<string, string>> | null;
}
