import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { warrantyCaseStates, warrantyResolutionTypes } from '../../platform/database/schema.js';

export class CreateWarrantyCaseDto {
  @IsOptional() @IsString() serviceCaseId?: string;
  @IsOptional() @IsString() externalOrderId?: string;
  @IsString() @MinLength(1) title!: string;
  @IsString() @MinLength(1) description!: string;
  @IsOptional() @IsString() @MinLength(1) evidenceRef?: string;
}

export class WarrantyTransitionDto {
  @IsIn(warrantyCaseStates) toState!: (typeof warrantyCaseStates)[number];
  @IsOptional() @IsString() reason?: string;
  @IsOptional() @IsString() evidenceRef?: string;
  @IsOptional() @IsString() correlationId?: string;
}

export class CreateResolutionDto {
  @IsIn(warrantyResolutionTypes) resolutionType!: (typeof warrantyResolutionTypes)[number];
  @IsString() @MinLength(1) description!: string;
}

export class AssignWarrantyCaseDto {
  @IsString() @MinLength(1) staffAccountId!: string;
}
