import { Body, Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { InternalAuthService } from './internal-auth.service.js';
import { LoginDto, RegisterDto } from './internal-auth.dto.js';

type RequestWithCookie = IncomingMessage & { actor?: unknown };

@Controller('v1/auth')
export class InternalAuthController {
  constructor(@Inject(InternalAuthService) private readonly auth: InternalAuthService) {}

  @Post('register')
  async register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }

  @Post('login')
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: ServerResponse) {
    const result = await this.auth.login(body.email, body.password);
    response.setHeader('Set-Cookie', this.auth.cookieHeader(result.token, result.expiresAt));
    return { account: result.actor, expiresAt: result.expiresAt };
  }

  @Post('logout')
  async logout(@Req() request: RequestWithCookie, @Res({ passthrough: true }) response: ServerResponse) {
    const token = this.cookieValue(request.headers.cookie, InternalAuthService.cookieName());
    await this.auth.revokeSession(token);
    response.setHeader('Set-Cookie', this.auth.clearCookieHeader());
    return { loggedOut: true };
  }

  @Get('session')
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
