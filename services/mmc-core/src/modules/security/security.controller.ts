import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { AuthorizationService } from './authorization.service.js';
import { CurrentActor } from './current-actor.decorator.js';
import type { Actor } from './security.types.js';

@Controller('v1')
@UseGuards(AuthGuard)
export class SecurityController {
  constructor(@Inject(AuthorizationService) private readonly authorization: AuthorizationService) {}

  @Get('me')
  me(@CurrentActor() actor: Actor) {
    return { id: actor.id, kind: actor.kind, status: actor.status, displayName: actor.displayName, roles: actor.roles };
  }

  @Get('me/permissions')
  permissions(@CurrentActor() actor: Actor) {
    return { permissions: this.authorization.permissions(actor) };
  }
}
