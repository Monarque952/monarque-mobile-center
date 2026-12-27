import { Body, Controller, Delete, Get, Inject, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { AuthorizationService } from './authorization.service.js';
import { IdentityService } from './identity.service.js';
import { CurrentActor } from './current-actor.decorator.js';
import type { Actor } from './security.types.js';
import { UpdateProfileDto } from './security.dto.js';

@Controller('v1')
@UseGuards(AuthGuard)
export class SecurityController {
  constructor(
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(IdentityService) private readonly identity: IdentityService,
  ) {}

  @Get('me')
  me(@CurrentActor() actor: Actor) {
    return { id: actor.id, kind: actor.kind, status: actor.status, displayName: actor.displayName, roles: actor.roles };
  }

  @Get('me/permissions')
  permissions(@CurrentActor() actor: Actor) {
    return { permissions: this.authorization.permissions(actor) };
  }

  @Patch('me/profile')
  updateProfile(@CurrentActor() actor: Actor, @Body() body: UpdateProfileDto) {
    return this.identity.updateAccount(actor.id, body);
  }

  @Delete('me/account')
  async closeAccount(@CurrentActor() actor: Actor) {
    const closed = await this.identity.closeAccount(actor.id);
    return { ...closed, historicalDataRetained: true };
  }
}
