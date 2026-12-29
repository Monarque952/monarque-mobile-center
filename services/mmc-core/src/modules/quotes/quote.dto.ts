import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsIn, IsISO8601, IsOptional, IsString, Matches, MinLength, ValidateNested } from 'class-validator';
import { currencies } from '../../platform/database/schema.js';

export class QuoteLineItemDto {
  @IsString() @MinLength(1) label!: string;
  @Matches(/^(0|[1-9]\d*)$/) amountMinor!: string;
}

export class CreateQuoteDto {
  @IsIn(currencies) currency!: (typeof currencies)[number];
  @Matches(/^(0|[1-9]\d*)$/) totalMinor!: string;
  @IsOptional() @Matches(/^(0|[1-9]\d*)$/) travelFeeMinor?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => QuoteLineItemDto) lineItems!: QuoteLineItemDto[];
  @IsString() @MinLength(1) terms!: string;
  @IsOptional() @IsISO8601() expiresAt?: string;
}
