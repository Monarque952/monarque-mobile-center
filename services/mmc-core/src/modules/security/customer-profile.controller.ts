import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { AuthorizationService } from './authorization.service.js';
import { CurrentActor } from './current-actor.decorator.js';
import { IdentityService } from './identity.service.js';
import type { Actor } from './security.types.js';

@Controller('v1/customers')
@UseGuards(AuthGuard)
export class CustomerProfileController {
  constructor(
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(IdentityService) private readonly identity: IdentityService,
  ) {}

  @Get(':accountId/profile')
  async profile(@Param('accountId') accountId: string, @CurrentActor() actor: Actor) {
    const account = await this.identity.getAccount(accountId);
    if (!account) return { id: accountId, unavailable: true };
    await this.authorization.requireOwnerOrPermission(actor, accountId, 'profile:read:any', 'customer-profile', accountId);
    return { id: account.id, kind: account.kind, status: account.status, displayName: account.displayName };
  }
}
