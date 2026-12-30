import { Body, Controller, Get, Inject, Param, Post, Query, Sse, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { AssignConversationDto, AttachmentScanResultDto, CreateConversationNoteDto, SendMessageDto, SetConversationStatusDto, UploadAttachmentDto } from './messaging.dto.js';
import { MessagingService } from './messaging.service.js';
import { MessagingEventsService } from './messaging-events.service.js';

@Controller('v1/staff')
@UseGuards(AuthGuard)
export class MessagingStaffController {
  constructor(@Inject(MessagingService) private readonly messaging: MessagingService, @Inject(MessagingEventsService) private readonly events: MessagingEventsService) {}

  @Sse('conversations/events')
  eventsStream(@CurrentActor() actor: Actor) {
    return this.events.staffStream(actor);
  }

  @Get('attachments')
  listAttachments(@CurrentActor() actor: Actor) {
    return this.messaging.listStaffAttachments(actor);
  }

  @Get('conversations')
  listConversations(@CurrentActor() actor: Actor, @Query('status') status?: string, @Query('assignedTo') assignedTo?: string, @Query('unread') unread?: string, @Query('q') query?: string, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    return this.messaging.listStaffConversations(actor, {
      ...(status ? { status } : {}),
      ...(assignedTo ? { assignedTo } : {}),
      unread: unread === 'true',
      ...(query ? { query } : {}),
      ...(cursor ? { cursor } : {}),
      ...(limit ? { limit } : {}),
    });
  }

  @Get('conversation-agents')
  listConversationAgents(@CurrentActor() actor: Actor) {
    return this.messaging.listConversationAgents(actor);
  }

  @Get('conversations/:conversationId')
  getConversationById(@CurrentActor() actor: Actor, @Param('conversationId') conversationId: string) {
    return this.messaging.getStaffConversationDetail(actor, conversationId);
  }

  @Post('conversations/:conversationId/read')
  markConversationRead(@CurrentActor() actor: Actor, @Param('conversationId') conversationId: string) {
    return this.messaging.markStaffConversationRead(actor, conversationId);
  }

  @Post('conversations/:conversationId/assign')
  assignConversation(@CurrentActor() actor: Actor, @Param('conversationId') conversationId: string, @Body() body: AssignConversationDto) {
    return this.messaging.assignConversation(actor, conversationId, body.assignedAgentId ?? null);
  }

  @Post('conversations/:conversationId/status')
  setConversationStatus(@CurrentActor() actor: Actor, @Param('conversationId') conversationId: string, @Body() body: SetConversationStatusDto) {
    return this.messaging.setConversationStatus(actor, conversationId, body.status);
  }

  @Get('conversations/:conversationId/notes')
  listConversationNotes(@CurrentActor() actor: Actor, @Param('conversationId') conversationId: string) {
    return this.messaging.listConversationNotes(actor, conversationId);
  }

  @Post('conversations/:conversationId/notes')
  addConversationNote(@CurrentActor() actor: Actor, @Param('conversationId') conversationId: string, @Body() body: CreateConversationNoteDto) {
    return this.messaging.addConversationNote(actor, conversationId, body.body);
  }

  @Get('customers/:accountId/conversation')
  getConversation(@CurrentActor() actor: Actor, @Param('accountId') accountId: string) {
    return this.messaging.getStaffConversation(actor, accountId);
  }

  @Get('customers/:accountId/conversation/messages')
  getMessages(@CurrentActor() actor: Actor, @Param('accountId') accountId: string) {
    return this.messaging.getStaffConversation(actor, accountId).then((result) => result.messages);
  }

  @Post('customers/:accountId/conversation/messages')
  sendMessage(@CurrentActor() actor: Actor, @Param('accountId') accountId: string, @Body() body: SendMessageDto) {
    return this.messaging.sendStaffMessage(actor, accountId, body);
  }

  @Post('customers/:accountId/conversation/attachments')
  uploadAttachment(@CurrentActor() actor: Actor, @Param('accountId') accountId: string, @Body() body: UploadAttachmentDto) {
    return this.messaging.uploadStaffAttachment(actor, accountId, body.mimeType, body.fileName, body.contentBase64);
  }

  @Get('attachments/:attachmentId')
  downloadAttachment(@CurrentActor() actor: Actor, @Param('attachmentId') attachmentId: string) {
    return this.messaging.downloadStaffAttachment(actor, attachmentId);
  }

  @Post('attachments/:attachmentId/scan')
  scanResult(@CurrentActor() actor: Actor, @Param('attachmentId') attachmentId: string, @Body() body: AttachmentScanResultDto) {
    return this.messaging.setScanResult(actor, attachmentId, body.scanStatus);
  }
}
