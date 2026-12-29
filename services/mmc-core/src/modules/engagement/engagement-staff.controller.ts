import { Body, Controller, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { ResolveCallbackRequestDto } from './engagement.dto.js';
import { EngagementService } from './engagement.service.js';

@Controller('v1/staff/callback-requests')
@UseGuards(AuthGuard)
export class EngagementStaffController {
  constructor(@Inject(EngagementService) private readonly engagement: EngagementService) {}

  @Post(':id/status')
  resolve(@CurrentActor() actor: Actor, @Param('id') id: string, @Body() body: ResolveCallbackRequestDto) { return this.engagement.resolveCallback(actor, id, body.status); }
}
