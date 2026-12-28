import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { InternalAuthService } from './internal-auth.service.js';
import type { Actor } from './security.types.js';

export type AuthenticatedRequest = IncomingMessage & { actor?: Actor };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(InternalAuthService) private readonly auth: InternalAuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.cookieValue(request.headers.cookie, InternalAuthService.cookieName());
    const actor = await this.auth.resolveSession(token);
    if (!actor || actor.status !== 'ACTIVE') throw new UnauthorizedException('Identity is not active or linked');
    request.actor = actor;
    return true;
  }

  private cookieValue(header: string | undefined, name: string): string {
    const value = header?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
    return value ? decodeURIComponent(value.slice(name.length + 1)) : '';
  }
}
