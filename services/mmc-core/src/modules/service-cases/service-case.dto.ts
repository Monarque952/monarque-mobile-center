import { IsIn, IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { deviceCategories, serviceCaseStates, serviceCaseTypes } from '../../platform/database/schema.js';

export class CreateDeviceDto {
  @IsIn(deviceCategories)
  category!: (typeof deviceCategories)[number];

  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() model?: string;
  @IsOptional() @IsString() serialNumber?: string;
  @IsOptional() @IsString() imei?: string;
  @IsOptional() @IsString() storage?: string;
  @IsOptional() @IsString() color?: string;
  @IsOptional() @IsInt() @Min(1900) @Max(2100) purchaseYear?: number;
  @IsOptional() @IsString() description?: string;
}

export class CreateServiceCaseDto {
  @IsString() @MinLength(1) deviceId!: string;
  @IsIn(serviceCaseTypes) caseType!: (typeof serviceCaseTypes)[number];
  @IsString() @MinLength(1) title!: string;
  @IsString() @MinLength(1) problemDescription!: string;
}

export class UpdateDeviceDto {
  @IsOptional() @IsIn(deviceCategories) category?: (typeof deviceCategories)[number];
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() model?: string;
  @IsOptional() @IsString() serialNumber?: string;
  @IsOptional() @IsString() imei?: string;
  @IsOptional() @IsString() storage?: string;
  @IsOptional() @IsString() color?: string;
  @IsOptional() @IsInt() @Min(1900) @Max(2100) purchaseYear?: number;
  @IsOptional() @IsString() description?: string;
}

export class UpdateServiceCaseDto {
  @IsOptional() @IsString() @MinLength(1) title?: string;
  @IsOptional() @IsString() @MinLength(1) problemDescription?: string;
}

export class TransitionServiceCaseDto {
  @IsIn(serviceCaseStates) toState!: (typeof serviceCaseStates)[number];
  @IsOptional() @IsString() reason?: string;
  @IsOptional() @IsString() evidenceRef?: string;
  @IsOptional() @IsString() correlationId?: string;
}

export class AssignTechnicianDto {
  @IsString() @MinLength(1) technicianAccountId!: string;
}

export class VerifyOwnershipDto {
  @IsString() @MinLength(1) evidenceRef!: string;
}
