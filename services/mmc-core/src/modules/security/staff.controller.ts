import { Body, Controller, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { AuditService } from './audit.service.js';
import { AuthorizationService } from './authorization.service.js';
import { CurrentActor } from './current-actor.decorator.js';
import { IdentityService } from './identity.service.js';
import { CreateIdentityLinkDto, GrantRoleDto } from './security.dto.js';
import type { Actor } from './security.types.js';

@Controller('v1/staff')
@UseGuards(AuthGuard)
export class StaffController {
  constructor(
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(IdentityService) private readonly identity: IdentityService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Post('identity-links')
  async createIdentityLink(@Body() body: CreateIdentityLinkDto, @CurrentActor() actor: Actor) {
    this.authorization.requireRole(actor, ['ADMIN', 'SUPER_ADMIN']);
    const created = await this.identity.createIdentityLink(body);
    await this.audit.record({ actorAccountId: actor.id, action: 'IDENTITY_LINK_CREATED', subjectType: 'account', subjectId: created.id, outcome: 'SUCCESS' });
    return created;
  }

  @Post('accounts/:accountId/suspend')
  async suspend(@Param('accountId') accountId: string, @CurrentActor() actor: Actor) {
    this.authorization.requireRole(actor, ['ADMIN', 'SUPER_ADMIN']);
    await this.identity.suspendAccount(accountId);
    await this.audit.record({ actorAccountId: actor.id, action: 'ACCOUNT_SUSPENDED', subjectType: 'account', subjectId: accountId, outcome: 'SUCCESS' });
    return { id: accountId, status: 'SUSPENDED' };
  }

  @Post('accounts/:accountId/roles')
  async grantRole(@Param('accountId') accountId: string, @Body() body: GrantRoleDto, @CurrentActor() actor: Actor) {
    this.authorization.requireRole(actor, ['ADMIN', 'SUPER_ADMIN']);
    await this.identity.grantRole(accountId, body.role, actor.id);
    await this.audit.record({ actorAccountId: actor.id, action: 'ROLE_GRANTED', subjectType: 'account', subjectId: accountId, outcome: 'SUCCESS', metadata: { role: body.role } });
    return { id: accountId, role: body.role };
  }
}
