import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { createHash, randomUUID } from 'node:crypto';
import {
  attachmentScanStatuses,
  attachments,
  conversationStatuses,
  conversations,
  messageKinds,
  messages,
  type AttachmentScanStatus,
  type MessageKind,
} from '../../platform/database/schema.js';
import { DatabaseService } from '../../platform/database/database.service.js';
import { AuditService } from '../security/audit.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import { OutboxService } from '../outbox/outbox.service.js';
import type { Actor } from '../security/security.types.js';
import { PrivateObjectStorageService } from './private-object-storage.service.js';
import type { AttachmentView, ConversationView, MessageView } from './messaging.types.js';

const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'application/pdf', 'audio/mpeg', 'audio/wav']);
const maxAttachmentBytes = 10 * 1024 * 1024;

@Injectable()
export class MessagingService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PrivateObjectStorageService) private readonly storage: PrivateObjectStorageService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  async getOwnConversation(actor: Actor): Promise<{ conversation: ConversationView; messages: MessageView[] }> {
    this.authorization.requireClient(actor);
    const conversation = await this.getOrCreateConversation(actor.id);
    return { conversation: this.conversationView(conversation), messages: await this.listMessages(actor, conversation.id) };
  }

  async getStaffConversation(actor: Actor, clientAccountId: string): Promise<{ conversation: ConversationView; messages: MessageView[] }> {
    this.authorization.requireMessagingStaff(actor);
    const conversation = await this.findConversation(clientAccountId);
    if (!conversation) throw new NotFoundException('Conversation not found');
    return { conversation: this.conversationView(conversation), messages: await this.listMessages(actor, conversation.id) };
  }

  async sendOwnMessage(actor: Actor, input: { kind: MessageKind; clientMessageId: string; body?: string; attachmentIds?: string[] }) {
    this.authorization.requireClient(actor);
    const conversation = await this.getOrCreateConversation(actor.id);
    return this.sendMessage(actor, conversation.id, input);
  }

  async sendStaffMessage(actor: Actor, clientAccountId: string, input: { kind: MessageKind; clientMessageId: string; body?: string; attachmentIds?: string[] }) {
    this.authorization.requireMessagingStaff(actor);
    const conversation = await this.findConversation(clientAccountId);
    if (!conversation) throw new NotFoundException('Conversation not found');
    return this.sendMessage(actor, conversation.id, input);
  }

  async uploadOwnAttachment(actor: Actor, mimeType: string, fileName: string, contentBase64: string) {
    this.authorization.requireClient(actor);
    const conversation = await this.getOrCreateConversation(actor.id);
    return this.uploadAttachment(actor, conversation.id, mimeType, fileName, contentBase64);
  }

  async uploadStaffAttachment(actor: Actor, clientAccountId: string, mimeType: string, fileName: string, contentBase64: string) {
    this.authorization.requireMessagingStaff(actor);
    const conversation = await this.findConversation(clientAccountId);
    if (!conversation) throw new NotFoundException('Conversation not found');
    return this.uploadAttachment(actor, conversation.id, mimeType, fileName, contentBase64);
  }

  async downloadOwnAttachment(actor: Actor, attachmentId: string): Promise<StreamableFile> {
    const attachment = await this.getAttachmentForActor(actor, attachmentId);
    return this.download(attachment);
  }

  async downloadStaffAttachment(actor: Actor, attachmentId: string): Promise<StreamableFile> {
    this.authorization.requireMessagingStaff(actor);
    const attachment = await this.getAttachmentForActor(actor, attachmentId);
    return this.download(attachment);
  }

  async listStaffAttachments(actor: Actor) {
    this.authorization.requireMessagingStaff(actor);
    const rows = await this.database.db.select().from(attachments).orderBy(asc(attachments.createdAt));
    return rows.map((row) => ({
      ...this.attachmentView(row),
      senderName: 'Conversation client',
    }));
  }

  async setScanResult(actor: Actor, attachmentId: string, scanStatus: AttachmentScanStatus) {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN'].includes(role))) throw new ForbiddenException('Attachment scanning is restricted');
    const current = await this.database.db.select().from(attachments).where(eq(attachments.id, attachmentId)).limit(1);
    if (!current[0]) throw new NotFoundException('Attachment not found');
    if (current[0].scanStatus !== 'QUARANTINED') throw new ConflictException('Attachment scan is already finalized');
    await this.database.db.update(attachments).set({ scanStatus, scannedAt: new Date() }).where(and(eq(attachments.id, attachmentId), eq(attachments.scanStatus, 'QUARANTINED')));
    await this.audit.record({ actorAccountId: actor.id, action: 'ATTACHMENT_SCAN_RESULT', subjectType: 'attachment', subjectId: attachmentId, outcome: 'SUCCESS', metadata: { scanStatus } });
    return { id: attachmentId, scanStatus };
  }

  private async getOrCreateConversation(clientAccountId: string) {
    const existing = await this.findConversation(clientAccountId);
    if (existing) return existing;
    const id = randomUUID();
    await this.database.db.insert(conversations).values({ id, clientAccountId, status: 'OPEN' }).onConflictDoNothing({ target: conversations.clientAccountId });
    const created = await this.findConversation(clientAccountId);
    if (!created) throw new Error('Conversation could not be created');
    return created;
  }

  private async findConversation(clientAccountId: string) {
    const rows = await this.database.db.select().from(conversations).where(eq(conversations.clientAccountId, clientAccountId)).limit(1);
    return rows[0] ?? null;
  }

  private async getConversation(conversationId: string) {
    const rows = await this.database.db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
    if (!rows[0]) throw new NotFoundException('Conversation not found');
    return rows[0];
  }

  private async listMessages(actor: Actor, conversationId: string): Promise<MessageView[]> {
    const conversation = await this.getConversation(conversationId);
    this.authorization.requireConversationAccess(actor, conversation.clientAccountId);
    const messageRows = await this.database.db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(asc(messages.createdAt));
    const messageIds = messageRows.map((message) => message.id);
    const attachmentRows = messageIds.length === 0 ? [] : await this.database.db.select().from(attachments).where(inArray(attachments.messageId, messageIds));
    return messageRows.map((message) => ({ ...this.messageView(message), attachments: attachmentRows.filter((attachment) => attachment.messageId === message.id).map((attachment) => this.attachmentView(attachment)) }));
  }

  private async sendMessage(actor: Actor, conversationId: string, input: { kind: MessageKind; clientMessageId: string; body?: string; attachmentIds?: string[] }) {
    const conversation = await this.getConversation(conversationId);
    this.authorization.requireConversationAccess(actor, conversation.clientAccountId);
    this.validateMessage(input.kind, input.body, input.attachmentIds);
    const ids = input.attachmentIds ?? [];
    const existing = await this.database.db.select().from(messages).where(and(eq(messages.conversationId, conversationId), eq(messages.clientMessageId, input.clientMessageId))).limit(1);
    if (existing[0]) return this.messageWithAttachments(existing[0]);
    const now = new Date();
    const id = randomUUID();
    const created = await this.database.db.transaction(async (transaction) => {
      if (ids.length > 0) {
        const pending = await transaction.select({ id: attachments.id }).from(attachments).where(and(inArray(attachments.id, ids), eq(attachments.conversationId, conversationId), eq(attachments.scanStatus, 'QUARANTINED')));
        if (pending.length !== ids.length) throw new ConflictException('Attachment is missing, foreign or already attached');
      }
      const inserted = await transaction.insert(messages).values({ id, conversationId, authorAccountId: actor.id, kind: input.kind, body: input.body ?? null, clientMessageId: input.clientMessageId, createdAt: now }).returning();
      if (inserted.length !== 1) throw new ConflictException('Message idempotency conflict; retry the read');
      if (ids.length > 0) await transaction.update(attachments).set({ messageId: id }).where(and(inArray(attachments.id, ids), eq(attachments.conversationId, conversationId), isNull(attachments.messageId)));
      await transaction.update(conversations).set({ updatedAt: now }).where(eq(conversations.id, conversationId));
      if (actor.id !== conversation.clientAccountId) {
        await this.outbox.enqueueInTransaction(transaction, {
          eventType: 'MESSAGE_CREATED', aggregateType: 'message', aggregateId: id, aggregateVersion: 1,
          payload: { recipientAccountId: conversation.clientAccountId, templateKey: 'message_received', objectReference: conversationId, metadata: { messageKind: input.kind } },
        });
      }
      return inserted[0];
    });
    if (!created) throw new ConflictException('Message could not be created');
    return this.messageWithAttachments(created);
  }

  private async uploadAttachment(actor: Actor, conversationId: string, mimeType: string, fileName: string, contentBase64: string) {
    const conversation = await this.getConversation(conversationId);
    this.authorization.requireConversationAccess(actor, conversation.clientAccountId);
    if (!allowedMimeTypes.has(mimeType)) throw new ConflictException('MIME type is not allowed');
    const normalizedFileName = fileName.trim();
    if (!normalizedFileName || normalizedFileName.length > 255 || normalizedFileName.includes('/') || normalizedFileName.includes('\\')) throw new ConflictException('Attachment file name is invalid');
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(contentBase64)) throw new ConflictException('Invalid base64 attachment');
    let content: Buffer;
    try { content = Buffer.from(contentBase64, 'base64'); } catch { throw new ConflictException('Invalid base64 attachment'); }
    if (content.length === 0 || content.length > maxAttachmentBytes) throw new ConflictException('Attachment size is outside the allowed range');
    const id = randomUUID();
    const objectKey = `${randomUUID()}.bin`;
    const sha256 = createHash('sha256').update(content).digest('hex');
    await this.storage.put(objectKey, content);
    await this.database.db.insert(attachments).values({ id, conversationId, objectKey, fileName: normalizedFileName, mimeType, byteSize: content.length, sha256, scanStatus: 'QUARANTINED' });
    await this.audit.record({ actorAccountId: actor.id, action: 'ATTACHMENT_UPLOADED', subjectType: 'attachment', subjectId: id, outcome: 'SUCCESS', metadata: { conversationId, mimeType, byteSize: content.length, sha256 } });
    return { id, fileName: normalizedFileName, mimeType, byteSize: content.length, sha256, scanStatus: 'QUARANTINED' as const };
  }

  private async getAttachmentForActor(actor: Actor, attachmentId: string) {
    const rows = await this.database.db.select({ attachment: attachments, conversationClientId: conversations.clientAccountId }).from(attachments).innerJoin(conversations, eq(conversations.id, attachments.conversationId)).where(eq(attachments.id, attachmentId)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Attachment not found');
    this.authorization.requireConversationAccess(actor, row.conversationClientId);
    if (row.attachment.scanStatus === 'QUARANTINED') throw new ConflictException('Attachment is still quarantined');
    if (row.attachment.scanStatus === 'REJECTED') throw new NotFoundException('Attachment is unavailable');
    return row.attachment;
  }

  private async download(attachment: typeof attachments.$inferSelect): Promise<StreamableFile> {
    try {
      const content = await this.storage.read(attachment.objectKey);
      return new StreamableFile(content, { type: attachment.mimeType, disposition: 'attachment' });
    } catch {
      throw new NotFoundException('Attachment object unavailable');
    }
  }

  private async messageWithAttachments(message: typeof messages.$inferSelect): Promise<MessageView> {
    const attachmentRows = await this.database.db.select().from(attachments).where(eq(attachments.messageId, message.id));
    return { ...this.messageView(message), attachments: attachmentRows.map((attachment) => this.attachmentView(attachment)) };
  }

  private validateMessage(kind: MessageKind, body?: string, attachmentIds?: string[]): void {
    if (!(messageKinds as readonly string[]).includes(kind)) throw new ConflictException('Unknown message kind');
    if (kind === 'TEXT' && !body?.trim()) throw new ConflictException('Text messages require a body');
    if (kind !== 'TEXT' && (!attachmentIds || attachmentIds.length === 0)) throw new ConflictException('This message kind requires an attachment');
  }

  private conversationView(row: typeof conversations.$inferSelect): ConversationView {
    return { ...row, status: this.value(conversationStatuses, row.status, 'conversation status') };
  }

  private messageView(row: typeof messages.$inferSelect): Omit<MessageView, 'attachments'> {
    return { ...row, kind: this.value(messageKinds, row.kind, 'message kind') };
  }

  private attachmentView(row: typeof attachments.$inferSelect): AttachmentView {
    return { id: row.id, messageId: row.messageId, fileName: row.fileName, mimeType: row.mimeType, byteSize: row.byteSize, sha256: row.sha256, scanStatus: this.value(attachmentScanStatuses, row.scanStatus, 'attachment scan status'), createdAt: row.createdAt, scannedAt: row.scannedAt };
  }

  private value<const T extends readonly string[]>(values: T, value: string, label: string): T[number] {
    if ((values as readonly string[]).includes(value)) return value as T[number];
    throw new Error(`Invalid ${label} stored in database`);
  }
}
