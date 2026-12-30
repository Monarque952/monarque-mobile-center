import { ArrayMaxSize, IsArray, IsBase64, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { attachmentScanStatuses, messageKinds } from '../../platform/database/schema.js';
import { conversationStatuses } from '../../platform/database/schema.js';

export class SendMessageDto {
  @IsIn(messageKinds) kind!: (typeof messageKinds)[number];
  @IsString() @MinLength(1) clientMessageId!: string;
  @IsOptional() @IsString() body?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(5) @IsString({ each: true }) attachmentIds?: string[];
}

export class UploadAttachmentDto {
  @IsIn(['image/jpeg', 'image/png', 'application/pdf', 'audio/mpeg', 'audio/wav']) mimeType!: string;
  @IsString() @MinLength(1) @MaxLength(255) fileName!: string;
  @IsBase64() @Matches(/^[A-Za-z0-9+/]+={0,2}$/) contentBase64!: string;
}

export class AttachmentScanResultDto {
  @IsIn(attachmentScanStatuses) scanStatus!: (typeof attachmentScanStatuses)[number];
}

export class AssignConversationDto {
  @IsOptional() @IsString() @MaxLength(128) assignedAgentId?: string | null;
}

export class SetConversationStatusDto {
  @IsIn(conversationStatuses) status!: (typeof conversationStatuses)[number];
}

export class CreateConversationNoteDto {
  @IsString() @MinLength(1) @MaxLength(4000) body!: string;
}
