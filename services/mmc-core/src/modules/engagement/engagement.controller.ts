import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { CreateCallbackRequestDto, CreateFeedbackDto } from './engagement.dto.js';
import { EngagementService } from './engagement.service.js';

@Controller('v1')
@UseGuards(AuthGuard)
export class EngagementController {
  constructor(@Inject(EngagementService) private readonly engagement: EngagementService) {}

  @Post('callback-requests')
  createCallback(@CurrentActor() actor: Actor, @Body() body: CreateCallbackRequestDto) { return this.engagement.createCallback(actor, body); }

  @Get('callback-requests')
  listCallbacks(@CurrentActor() actor: Actor) { return this.engagement.listCallbacks(actor); }

  @Get('callback-requests/:id')
  getCallback(@CurrentActor() actor: Actor, @Param('id') id: string) { return this.engagement.getCallback(actor, id); }

  @Post('service-cases/:caseId/feedback')
  createFeedback(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: CreateFeedbackDto) { return this.engagement.createFeedback(actor, caseId, body); }

  @Get('service-cases/:caseId/feedback')
  getFeedback(@CurrentActor() actor: Actor, @Param('caseId') caseId: string) { return this.engagement.getFeedback(actor, caseId); }
}
