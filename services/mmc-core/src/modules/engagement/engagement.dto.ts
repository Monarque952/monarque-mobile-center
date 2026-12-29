import { IsIn, IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { callbackRequestChannels, callbackRequestStatuses } from '../../platform/database/schema.js';

export class CreateCallbackRequestDto {
  @IsOptional() @IsString() serviceRequestId?: string;
  @IsString() @MinLength(10) reason!: string;
  @IsIn(callbackRequestChannels) preferredChannel!: (typeof callbackRequestChannels)[number];
}

export class ResolveCallbackRequestDto {
  @IsIn(callbackRequestStatuses) status!: (typeof callbackRequestStatuses)[number];
}

export class CreateFeedbackDto {
  @IsInt() @Min(1) @Max(5) rating!: number;
  @IsOptional() @IsString() @MinLength(1) comment?: string;
}
