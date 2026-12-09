import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { BusinessCardFileDto } from "./business-card.dto";

const emptyToUndefined = ({ value }: { value: unknown }) => (value === "" ? undefined : value);

export class CustomerContactDto {
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(80) nickname?: string;
  @IsOptional() @Transform(emptyToUndefined) @IsEmail() @MaxLength(120) email?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(40) mobile?: string;
  @IsOptional() @IsString() @MaxLength(60) jobRank?: string;
  @IsOptional() @IsString() @MaxLength(100) position?: string;
  @IsOptional() @Transform(emptyToUndefined) @IsDateString() birthday?: string;
  @IsOptional() @IsString() @MaxLength(20) gender?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) socialAccounts?: Array<{ platform: string; account: string }>;
  @IsOptional() @IsArray() @ArrayMaxSize(20) phoneNumbers?: Array<{ areaCode: string; number: string }>;
  @IsOptional() @IsString() @MaxLength(200) avatarUrl?: string;
  @IsOptional() @ValidateNested() @Type(() => BusinessCardFileDto) businessCardFront?: BusinessCardFileDto;
  @IsOptional() @ValidateNested() @Type(() => BusinessCardFileDto) businessCardBack?: BusinessCardFileDto;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => BusinessCardFileDto) businessCardFiles?: BusinessCardFileDto[];
  @IsOptional() @IsString() @MaxLength(1000) contactNotes?: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}

export class CreateCustomerDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(60) customerType?: string;
  @IsOptional() @IsString() @MaxLength(60) source?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsString() @MaxLength(40) level?: string;
  @IsOptional() @IsString() @MaxLength(60) stage?: string;
  @IsOptional() @IsString() @MaxLength(80) industry?: string;
  @IsOptional() @IsString() @MaxLength(60) country?: string;
  @IsOptional() @IsString() @MaxLength(60) province?: string;
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(40) fax?: string;
  @IsOptional() @IsEmail() @MaxLength(120) email?: string;
  @IsOptional() @IsString() @MaxLength(1000) remark?: string;
  @IsOptional() @IsString() @MaxLength(120) payerName?: string | null;
  @IsOptional() @IsString() @MaxLength(120) payerBank?: string | null;
  @IsOptional() @IsString() @MaxLength(120) payerAccount?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => CustomerContactDto)
  contacts?: CustomerContactDto[];
}

export class UpdateCustomerDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(60) customerType?: string;
  @IsOptional() @IsString() @MaxLength(60) source?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsString() @MaxLength(40) level?: string;
  @IsOptional() @IsString() @MaxLength(60) stage?: string;
  @IsOptional() @IsString() @MaxLength(80) industry?: string;
  @IsOptional() @IsString() @MaxLength(60) country?: string;
  @IsOptional() @IsString() @MaxLength(60) province?: string;
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(40) fax?: string;
  @IsOptional() @IsEmail() @MaxLength(120) email?: string;
  @IsOptional() @IsString() @MaxLength(1000) remark?: string;
  @IsOptional() @IsString() @MaxLength(120) payerName?: string | null;
  @IsOptional() @IsString() @MaxLength(120) payerBank?: string | null;
  @IsOptional() @IsString() @MaxLength(120) payerAccount?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => CustomerContactDto)
  contacts?: CustomerContactDto[];
  @IsOptional() @IsBoolean() archived?: boolean;
}

export class ListCustomersQuery {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsString() pool?: string;
  @IsOptional() @IsString() stage?: string;
  @IsOptional() @IsString() industry?: string;
  @IsOptional() @IsString() ownerId?: string;
  @IsOptional() archived?: boolean | "true" | "false";
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) pageSize?: number;
}

export class CreateCustomerContactDto {
  @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
  @IsOptional() @IsString() @MaxLength(80) nickname?: string;
  @IsOptional() @IsEmail() @MaxLength(120) email?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(40) mobile?: string;
  @IsOptional() @IsString() @MaxLength(60) jobRank?: string;
  @IsOptional() @IsString() @MaxLength(100) position?: string;
  @IsOptional() @IsDateString() birthday?: string;
  @IsOptional() @IsString() @MaxLength(20) gender?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) socialAccounts?: Array<{ platform: string; account: string }>;
  @IsOptional() @IsArray() @ArrayMaxSize(20) phoneNumbers?: Array<{ areaCode: string; number: string }>;
  @IsOptional() @IsString() @MaxLength(200) avatarUrl?: string;
  @IsOptional() @ValidateNested() @Type(() => BusinessCardFileDto) businessCardFront?: BusinessCardFileDto;
  @IsOptional() @ValidateNested() @Type(() => BusinessCardFileDto) businessCardBack?: BusinessCardFileDto;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => BusinessCardFileDto) businessCardFiles?: BusinessCardFileDto[];
  @IsOptional() @IsString() @MaxLength(1000) contactNotes?: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}
