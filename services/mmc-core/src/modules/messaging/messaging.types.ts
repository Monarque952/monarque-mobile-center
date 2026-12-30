import type { AttachmentScanStatus, ConversationStatus, MessageKind } from '../../platform/database/schema.js';

export interface ConversationView {
  id: string;
  clientAccountId: string;
  assignedAgentId: string | null;
  status: ConversationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageView {
  id: string;
  conversationId: string;
  authorAccountId: string;
  kind: MessageKind;
  body: string | null;
  clientMessageId: string;
  createdAt: Date;
  attachments: AttachmentView[];
}

export interface ConversationNoteView {
  id: string;
  conversationId: string;
  authorAccountId: string;
  authorName: string;
  body: string;
  createdAt: Date;
}

export interface AttachmentView {
  id: string;
  messageId: string | null;
  fileName: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  scanStatus: AttachmentScanStatus;
  createdAt: Date;
  scannedAt: Date | null;
}
