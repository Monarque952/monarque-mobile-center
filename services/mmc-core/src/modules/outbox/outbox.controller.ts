import { Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { NotificationService } from './notification.service.js';

@Controller('v1/notifications')
@UseGuards(AuthGuard)
export class NotificationController {
  constructor(@Inject(NotificationService) private readonly notifications: NotificationService) {}

  @Get()
  list(@CurrentActor() actor: Actor) {
    return this.notifications.list(actor);
  }

  @Post(':notificationId/read')
  markRead(@CurrentActor() actor: Actor, @Param('notificationId') notificationId: string) {
    return this.notifications.markRead(actor, notificationId);
  }
}
