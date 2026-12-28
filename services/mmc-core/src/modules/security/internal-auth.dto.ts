import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ type: String, minLength: 1 })
  @IsString() @MinLength(1) displayName!: string;
  @ApiProperty({ type: String, format: 'email' })
  @IsEmail() email!: string;
  @ApiProperty({ type: String, minLength: 12, format: 'password', writeOnly: true })
  @IsString() @MinLength(12) password!: string;
  @ApiProperty({ type: String, required: false })
  @IsOptional() @IsString() phone?: string;
}

export class LoginDto {
  @ApiProperty({ type: String, format: 'email' })
  @IsEmail() email!: string;
  @ApiProperty({ type: String, minLength: 1, format: 'password', writeOnly: true })
  @IsString() @MinLength(1) password!: string;
}

export class EmailActionRequestDto {
  @ApiProperty({ type: String, format: 'email' })
  @IsEmail() email!: string;
}

export class TokenConfirmationDto {
  @ApiProperty({ type: String, minLength: 32, writeOnly: true })
  @IsString() @MinLength(32) token!: string;
}

export class PasswordResetConfirmDto extends TokenConfirmationDto {
  @ApiProperty({ type: String, minLength: 12, format: 'password', writeOnly: true })
  @IsString() @MinLength(12) password!: string;
}
