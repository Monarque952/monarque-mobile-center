import { Body, Controller, Get, Inject, Param, Post, Sse, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { MessagingService } from './messaging.service.js';
import { SendMessageDto, UploadAttachmentDto } from './messaging.dto.js';
import { MessagingEventsService } from './messaging-events.service.js';

@Controller('v1/me/conversation')
@UseGuards(AuthGuard)
export class MessagingController {
  constructor(@Inject(MessagingService) private readonly messaging: MessagingService, @Inject(MessagingEventsService) private readonly events: MessagingEventsService) {}

  @Sse('events')
  eventsStream(@CurrentActor() actor: Actor) {
    return this.events.clientStream(actor);
  }

  @Get()
  getConversation(@CurrentActor() actor: Actor) {
    return this.messaging.getOwnConversation(actor);
  }

  @Get('messages')
  getMessages(@CurrentActor() actor: Actor) {
    return this.messaging.getOwnConversation(actor).then((result) => result.messages);
  }

  @Post('messages')
  sendMessage(@CurrentActor() actor: Actor, @Body() body: SendMessageDto) {
    return this.messaging.sendOwnMessage(actor, body);
  }

  @Post('attachments')
  uploadAttachment(@CurrentActor() actor: Actor, @Body() body: UploadAttachmentDto) {
    return this.messaging.uploadOwnAttachment(actor, body.mimeType, body.fileName, body.contentBase64);
  }

  @Get('attachments/:attachmentId')
  downloadAttachment(@CurrentActor() actor: Actor, @Param('attachmentId') attachmentId: string) {
    return this.messaging.downloadOwnAttachment(actor, attachmentId);
  }
}
