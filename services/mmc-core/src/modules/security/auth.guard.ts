import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { IdentityService } from './identity.service.js';
import { OidcTokenVerifier } from './oidc-token-verifier.service.js';
import type { Actor } from './security.types.js';

export type AuthenticatedRequest = IncomingMessage & { actor?: Actor };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(OidcTokenVerifier) private readonly verifier: OidcTokenVerifier,
    @Inject(IdentityService) private readonly identity: IdentityService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    const token = header.slice('Bearer '.length).trim();
    if (!token) throw new UnauthorizedException('Bearer token required');
    const principal = await this.verifier.verify(token);
    const actor = await this.identity.resolveActor(principal.issuer, principal.subject);
    if (!actor || actor.status !== 'ACTIVE') throw new UnauthorizedException('Identity is not active or linked');
    request.actor = actor;
    return true;
  }
}
