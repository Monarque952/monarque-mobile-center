import { BadRequestException, Body, Controller, Delete, Get, Inject, Param, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { AuthorizationService } from './authorization.service.js';
import { IdentityService } from './identity.service.js';
import { CurrentActor } from './current-actor.decorator.js';
import type { Actor } from './security.types.js';
import { CloseAccountDto, UpdateNotificationPreferencesDto, UpdateProfileDto } from './security.dto.js';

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

  @Get('me/profile')
  profile(@CurrentActor() actor: Actor) {
    return this.identity.getAccount(actor.id);
  }

  @Get('me/preferences')
  preferences(@CurrentActor() actor: Actor) {
    return this.identity.getNotificationPreferences(actor.id);
  }

  @Patch('me/preferences')
  updatePreferences(@CurrentActor() actor: Actor, @Body() body: UpdateNotificationPreferencesDto) {
    return this.identity.updateNotificationPreferences(actor.id, body);
  }

  @Get('me/sessions')
  sessions(@CurrentActor() actor: Actor) {
    return this.identity.listSessions(actor.id);
  }

  @Delete('me/sessions/:sessionId')
  revokeSession(@CurrentActor() actor: Actor, @Param('sessionId') sessionId: string) {
    return this.identity.revokeSession(actor.id, sessionId);
  }

  @Delete('me/account')
  async closeAccount(@CurrentActor() actor: Actor, @Body() body?: CloseAccountDto) {
    if (!body?.confirmation?.trim() || body.confirmation.trim().toUpperCase() !== 'CLOTURER') {
      throw new BadRequestException('Account closure confirmation is required');
    }
    const closed = await this.identity.closeAccount(actor.id);
    return { ...closed, historicalDataRetained: true };
  }
}
