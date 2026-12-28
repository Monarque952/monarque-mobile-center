import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { AttachmentScanResultDto, SendMessageDto, UploadAttachmentDto } from './messaging.dto.js';
import { MessagingService } from './messaging.service.js';

@Controller('v1/staff')
@UseGuards(AuthGuard)
export class MessagingStaffController {
  constructor(@Inject(MessagingService) private readonly messaging: MessagingService) {}

  @Get('attachments')
  listAttachments(@CurrentActor() actor: Actor) {
    return this.messaging.listStaffAttachments(actor);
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
