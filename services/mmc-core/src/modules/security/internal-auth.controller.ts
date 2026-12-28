import { Body, Controller, Get, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBody, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { InternalAuthService } from './internal-auth.service.js';
import { EmailActionRequestDto, LoginDto, PasswordResetConfirmDto, RegisterDto, TokenConfirmationDto } from './internal-auth.dto.js';
import { AuthRateLimitGuard } from './auth-rate-limit.guard.js';

type RequestWithCookie = IncomingMessage & { actor?: unknown };

class RegisterResponse {
  @ApiProperty({ type: String })
  id!: string;
  @ApiProperty({ type: String })
  displayName!: string;
  @ApiProperty({ type: String })
  email!: string;
  @ApiProperty({ type: Boolean })
  emailVerificationRequired!: boolean;
}

class LoginResponse {
  @ApiProperty({ type: Object })
  account!: object;
  @ApiProperty({ type: Date, format: 'date-time' })
  expiresAt!: Date;
}

class LogoutResponse {
  @ApiProperty({ type: Boolean })
  loggedOut!: boolean;
}

class SessionResponse {
  @ApiProperty({ type: Boolean })
  authenticated!: boolean;
  @ApiProperty({ nullable: true, type: Object })
  account!: object | null;
}

class ActionRequestedResponse {
  @ApiProperty({ type: Boolean })
  requested!: boolean;
}

class EmailVerifiedResponse {
  @ApiProperty({ type: Boolean })
  verified!: boolean;
}

class PasswordResetResponse {
  @ApiProperty({ type: Boolean })
  reset!: boolean;
}

@Controller('v1/auth')
@ApiTags('Auth')
@UseGuards(AuthRateLimitGuard)
export class InternalAuthController {
  constructor(@Inject(InternalAuthService) private readonly auth: InternalAuthService) {}

  @Post('register')
  @ApiBody({ type: RegisterDto })
  @ApiResponse({ status: 201, type: RegisterResponse })
  async register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }

  @Post('login')
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 201, type: LoginResponse })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: ServerResponse) {
    const result = await this.auth.login(body.email, body.password);
    response.setHeader('Set-Cookie', this.auth.cookieHeader(result.token, result.expiresAt));
    return { account: result.actor, expiresAt: result.expiresAt };
  }

  @Post('email-verification/request')
  @ApiBody({ type: EmailActionRequestDto })
  @ApiResponse({ status: 201, type: ActionRequestedResponse })
  requestEmailVerification(@Body() body: EmailActionRequestDto) {
    return this.auth.requestEmailVerification(body.email);
  }

  @Post('email-verification/confirm')
  @ApiBody({ type: TokenConfirmationDto })
  @ApiResponse({ status: 201, type: EmailVerifiedResponse })
  confirmEmailVerification(@Body() body: TokenConfirmationDto) {
    return this.auth.confirmEmailVerification(body.token);
  }

  @Post('password-reset/request')
  @ApiBody({ type: EmailActionRequestDto })
  @ApiResponse({ status: 201, type: ActionRequestedResponse })
  requestPasswordReset(@Body() body: EmailActionRequestDto) {
    return this.auth.requestPasswordReset(body.email);
  }

  @Post('password-reset/confirm')
  @ApiBody({ type: PasswordResetConfirmDto })
  @ApiResponse({ status: 201, type: PasswordResetResponse })
  confirmPasswordReset(@Body() body: PasswordResetConfirmDto) {
    return this.auth.confirmPasswordReset(body.token, body.password);
  }

  @Post('logout')
  @ApiResponse({ status: 201, type: LogoutResponse })
  async logout(@Req() request: RequestWithCookie, @Res({ passthrough: true }) response: ServerResponse) {
    const token = this.cookieValue(request.headers.cookie, InternalAuthService.cookieName());
    await this.auth.revokeSession(token);
    response.setHeader('Set-Cookie', this.auth.clearCookieHeader());
    return { loggedOut: true };
  }

  @Get('session')
  @ApiResponse({ status: 200, type: SessionResponse })
  async session(@Req() request: RequestWithCookie) {
    const token = this.cookieValue(request.headers.cookie, InternalAuthService.cookieName());
    const account = await this.auth.resolveSession(token);
    return { authenticated: Boolean(account), account };
  }

  private cookieValue(header: string | undefined, name: string): string {
    const value = header?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
    return value ? decodeURIComponent(value.slice(name.length + 1)) : '';
  }
}
