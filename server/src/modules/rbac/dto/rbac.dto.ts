import { ArrayNotEmpty, IsArray, IsBoolean, IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { DataScope } from "../rbac.constants";

const DATA_SCOPES: DataScope[] = ["own", "own_public", "all"];

export class CreateRoleDto {
  @IsString() @MaxLength(60) code!: string;
  @IsString() @MaxLength(80) name!: string;
  @IsOptional() @IsString() @MaxLength(80) nameZh?: string;
  @IsOptional() @IsString() @MaxLength(300) description?: string;
  @IsOptional() @IsIn(DATA_SCOPES) dataScope?: DataScope;
}

export class UpdateRoleDto {
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(80) nameZh?: string;
  @IsOptional() @IsString() @MaxLength(300) description?: string;
  @IsOptional() @IsIn(DATA_SCOPES) dataScope?: DataScope;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class RolePermissionsDto {
  @IsArray() @ArrayNotEmpty() @IsString({ each: true }) codes!: string[];
}

export class MemberRolesDto {
  @IsArray() @IsString({ each: true }) roleIds!: string[];
}
