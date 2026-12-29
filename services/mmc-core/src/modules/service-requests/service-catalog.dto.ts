import { IsBoolean, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { serviceCatalogCategories, serviceCaseTypes } from '../../platform/database/schema.js';

export class CreateServiceCatalogItemDto {
  @IsString() @MinLength(2) code!: string;
  @IsIn(serviceCatalogCategories) category!: (typeof serviceCatalogCategories)[number];
  @IsString() @MinLength(1) name!: string;
  @IsString() @MinLength(1) description!: string;
  @IsOptional() @IsIn(serviceCaseTypes) defaultCaseType?: (typeof serviceCaseTypes)[number];
  @IsBoolean() requiresDevice!: boolean;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateServiceCatalogItemDto {
  @IsOptional() @IsString() @MinLength(2) code?: string;
  @IsOptional() @IsIn(serviceCatalogCategories) category?: (typeof serviceCatalogCategories)[number];
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsString() @MinLength(1) description?: string;
  @IsOptional() @IsIn(serviceCaseTypes) defaultCaseType?: (typeof serviceCaseTypes)[number];
  @IsOptional() @IsBoolean() requiresDevice?: boolean;
  @IsOptional() @IsBoolean() active?: boolean;
}
