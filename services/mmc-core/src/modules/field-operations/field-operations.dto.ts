import { IsBoolean, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { appointmentStates, availabilityStates, fieldVisitEventTypes, serviceLocationSources } from '../../platform/database/schema.js';

export class CreateServiceZoneDto {
  @IsString() @MinLength(2) code!: string;
  @IsString() @MinLength(1) city!: string;
  @IsString() @MinLength(1) name!: string;
  @IsNumber() @Min(-90) @Max(90) centerLatitude!: number;
  @IsNumber() @Min(-180) @Max(180) centerLongitude!: number;
  @IsInt() @Min(100) @Max(100000) radiusMeters!: number;
}

export class UpdateServiceZoneDto {
  @IsOptional() @IsString() @MinLength(1) city?: string;
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsNumber() @Min(-90) @Max(90) centerLatitude?: number;
  @IsOptional() @IsNumber() @Min(-180) @Max(180) centerLongitude?: number;
  @IsOptional() @IsInt() @Min(100) @Max(100000) radiusMeters?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class CreateServiceLocationDto {
  @IsString() @MinLength(1) label!: string;
  @IsString() @MinLength(1) addressLine!: string;
  @IsString() @MinLength(1) city!: string;
  @IsOptional() @IsString() landmark?: string;
  @IsNumber() @Min(-90) @Max(90) latitude!: number;
  @IsNumber() @Min(-180) @Max(180) longitude!: number;
  @IsNumber() @Min(0.1) @Max(10000) accuracyMeters!: number;
  @IsIn(serviceLocationSources) source!: (typeof serviceLocationSources)[number];
  @IsDateString() capturedAt!: string;
  @IsString() @MinLength(1) consentVersion!: string;
  @IsBoolean() locationConfirmed!: boolean;
}

export class CreateAppointmentDto {
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
}

export class RescheduleAppointmentDto {
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
  @IsString() @MinLength(1) reason!: string;
}

export class AppointmentDecisionDto {
  @IsOptional() @IsString() reason?: string;
}

export class CreateAvailabilityDto {
  @IsString() @MinLength(1) technicianAccountId!: string;
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
  @IsOptional() @IsIn(availabilityStates) state?: (typeof availabilityStates)[number];
}

export class CreateFieldAssignmentDto {
  @IsString() @MinLength(1) serviceRequestId!: string;
  @IsString() @MinLength(1) appointmentId!: string;
  @IsString() @MinLength(1) technicianAccountId!: string;
}

export class FieldVisitEventDto {
  @IsIn(fieldVisitEventTypes) eventType!: (typeof fieldVisitEventTypes)[number];
  @IsOptional() @IsDateString() occurredAt?: string;
  @IsOptional() @IsString() report?: string;
  @IsOptional() @IsString() evidenceRef?: string;
}

export class AppointmentStateFilterDto {
  @IsOptional() @IsIn(appointmentStates) state?: (typeof appointmentStates)[number];
}
