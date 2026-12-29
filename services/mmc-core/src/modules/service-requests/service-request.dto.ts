import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { serviceChannels, serviceRequestPriorities, serviceRequestSources, serviceRequestStates } from '../../platform/database/schema.js';

export class CreateServiceRequestDto {
  @IsString() @MinLength(1) serviceId!: string;
  @IsOptional() @IsString() deviceId?: string;
  @IsIn(serviceChannels) channel!: (typeof serviceChannels)[number];
  @IsString() @MinLength(1) title!: string;
  @IsString() @MinLength(1) problemDescription!: string;
  @IsOptional() @IsIn(serviceRequestPriorities) priority?: (typeof serviceRequestPriorities)[number];
  @IsOptional() @IsIn(serviceRequestSources) source?: (typeof serviceRequestSources)[number];
  @IsOptional() @IsString() @MinLength(1) campaignCode?: string;
  @IsOptional() @IsString() @MinLength(1) referralCode?: string;
}

export class UpdateServiceRequestDto {
  @IsOptional() @IsString() @MinLength(1) deviceId?: string;
  @IsOptional() @IsIn(serviceChannels) channel?: (typeof serviceChannels)[number];
  @IsOptional() @IsString() @MinLength(1) title?: string;
  @IsOptional() @IsString() @MinLength(1) problemDescription?: string;
  @IsOptional() @IsIn(serviceRequestPriorities) priority?: (typeof serviceRequestPriorities)[number];
}

export class QualifyServiceRequestDto {
  @IsIn(['QUALIFYING', 'NEEDS_INFORMATION', 'OUT_OF_ZONE', 'NO_SLOT', 'BLOCKED']) state!: (typeof serviceRequestStates)[number];
  @IsOptional() @IsString() reason?: string;
}

export class RejectServiceRequestDto {
  @IsString() @MinLength(1) reason!: string;
}

export class ConvertServiceRequestDto {
  @IsString() @MinLength(1) deviceId!: string;
}
