import { IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { accountKind, roles } from '../../platform/database/schema.js';

export class CreateIdentityLinkDto {
  @IsIn(accountKind)
  kind!: (typeof accountKind)[number];

  @IsString() @MinLength(1) issuer!: string;
  @IsString() @MinLength(1) subject!: string;
  @IsString() @MinLength(1) displayName!: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
  @IsArray() @IsIn(roles, { each: true }) roles!: (typeof roles)[number][];
}

export class GrantRoleDto {
  @IsIn(roles)
  role!: (typeof roles)[number];
}

export class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(1) displayName?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() address?: string;
}

export class CloseAccountDto {
  @IsString() @MinLength(1) confirmation!: string;
}

export class UpdateNotificationPreferencesDto {
  @IsOptional() @IsBoolean() inAppEnabled?: boolean;
  @IsOptional() @IsBoolean() emailEnabled?: boolean;
  @IsOptional() @IsBoolean() whatsappEnabled?: boolean;
}
