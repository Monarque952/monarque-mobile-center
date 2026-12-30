import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { and, asc, desc, eq, gt, ilike, inArray, isNull, lt, or, type SQL } from 'drizzle-orm';
import { createHash, randomUUID } from 'node:crypto';
import {
  attachmentScanStatuses,
  attachments,
  accountRoles,
  conversationStatuses,
  conversationNotes,
  conversationReads,
  conversations,
  identityAccounts,
  messageKinds,
  messages,
  serviceCases,
  serviceQuotes,
  appointments,
  warrantyCases,
  type AttachmentScanStatus,
  type MessageKind,
} from '../../platform/database/schema.js';
import { DatabaseService } from '../../platform/database/database.service.js';
import { AuditService } from '../security/audit.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import { OutboxService } from '../outbox/outbox.service.js';
import type { Actor } from '../security/security.types.js';
import { PrivateObjectStorageService } from './private-object-storage.service.js';
import type { AttachmentView, ConversationNoteView, ConversationView, MessageView } from './messaging.types.js';
import { MessagingEventsService } from './messaging-events.service.js';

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
    @Inject(MessagingEventsService) private readonly events: MessagingEventsService,
  ) {}

  async getOwnConversation(actor: Actor): Promise<{ conversation: ConversationView; messages: MessageView[] }> {
    this.authorization.requireClient(actor);
    const conversation = await this.getOrCreateConversation(actor.id);
    return { conversation: this.conversationView(conversation), messages: await this.listMessages(actor, conversation.id) };
  }

  async getStaffConversation(actor: Actor, clientAccountId: string): Promise<{ conversation: ConversationView; messages: MessageView[] }> {
    this.authorization.requireMessagingStaff(actor);
    // Support may open the single client thread before the client has sent
    // the first message. Creation remains idempotent on clientAccountId.
    const conversation = await this.getOrCreateConversation(clientAccountId);
    return { conversation: this.conversationView(conversation), messages: await this.listMessages(actor, conversation.id) };
  }

  async listStaffConversations(actor: Actor, filters: { status?: string; assignedTo?: string; unread?: boolean; query?: string; cursor?: string; limit?: string }) {
    this.authorization.requireMessagingStaff(actor);
    const parsedLimit = Math.min(Math.max(Number(filters.limit ?? 30) || 30, 1), 100);
    const conditions: SQL[] = [eq(identityAccounts.kind, 'CLIENT')];
    if (filters.status && conversationStatuses.includes(filters.status as typeof conversationStatuses[number])) conditions.push(eq(conversations.status, filters.status));
    if (filters.assignedTo === 'unassigned') conditions.push(isNull(conversations.assignedAgentId));
    else if (filters.assignedTo && filters.assignedTo !== 'mine') conditions.push(eq(conversations.assignedAgentId, filters.assignedTo));
    else if (filters.assignedTo === 'mine') conditions.push(eq(conversations.assignedAgentId, actor.id));
    if (filters.query?.trim()) {
      const q = `%${filters.query.trim()}%`;
      conditions.push(or(ilike(identityAccounts.displayName, q), ilike(identityAccounts.email, q), ilike(identityAccounts.phone, q))!);
    }
    if (filters.cursor) {
      const cursorDate = new Date(filters.cursor);
      if (!Number.isNaN(cursorDate.getTime())) conditions.push(lt(conversations.updatedAt, cursorDate));
    }
    const rows = await this.database.db.select({ conversation: conversations, client: identityAccounts })
      .from(conversations)
      .innerJoin(identityAccounts, eq(identityAccounts.id, conversations.clientAccountId))
      .where(and(...conditions))
      .orderBy(desc(conversations.updatedAt), desc(conversations.id))
      .limit(parsedLimit + 1);
    const hasMore = rows.length > parsedLimit;
    const page = rows.slice(0, parsedLimit);
    const items = await Promise.all(page.map(async ({ conversation, client }) => {
      const [latest, unreadCount] = await Promise.all([
        this.database.db.select({ message: messages, authorName: identityAccounts.displayName }).from(messages).innerJoin(identityAccounts, eq(identityAccounts.id, messages.authorAccountId)).where(eq(messages.conversationId, conversation.id)).orderBy(desc(messages.createdAt)).limit(1),
        this.unreadCount(actor.id, conversation.id, conversation.clientAccountId),
      ]);
      if (filters.unread && unreadCount === 0) return null;
      const last = latest[0];
      return {
        ...this.conversationView(conversation),
        client: { id: client.id, displayName: client.displayName, email: client.email, phone: client.phone, status: client.status, city: client.city },
        unreadCount,
        lastMessage: last ? { id: last.message.id, body: last.message.body, kind: this.value(messageKinds, last.message.kind, 'message kind'), createdAt: last.message.createdAt, authorName: last.authorName } : null,
      };
    }));
    const filtered = items.filter((item): item is NonNullable<typeof item> => item !== null);
    return { items: filtered, nextCursor: hasMore && filtered.length > 0 ? filtered.at(-1)?.updatedAt.toISOString() : null };
  }

  async listConversationAgents(actor: Actor) {
    this.authorization.requireMessagingStaff(actor);
    const rows = await this.database.db.select({ id: identityAccounts.id, displayName: identityAccounts.displayName, email: identityAccounts.email, role: accountRoles.role })
      .from(identityAccounts)
      .innerJoin(accountRoles, and(eq(accountRoles.accountId, identityAccounts.id), isNull(accountRoles.revokedAt)))
      .where(and(eq(identityAccounts.kind, 'STAFF'), eq(identityAccounts.status, 'ACTIVE'), inArray(accountRoles.role, ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'])))
      .orderBy(asc(identityAccounts.displayName));
    const agents = new Map<string, { id: string; displayName: string; email: string | null; roles: string[] }>();
    for (const row of rows) {
      const current = agents.get(row.id) ?? { id: row.id, displayName: row.displayName, email: row.email, roles: [] };
      current.roles.push(row.role);
      agents.set(row.id, current);
    }
    return [...agents.values()];
  }

  async getStaffConversationDetail(actor: Actor, conversationId: string) {
    this.authorization.requireMessagingStaff(actor);
    const conversation = await this.getConversation(conversationId);
    const client = await this.getClientSummary(conversation.clientAccountId);
    const [messagesView, notes, unreadCount] = await Promise.all([
      this.listMessages(actor, conversation.id),
      this.listConversationNotes(actor, conversation.id),
      this.unreadCount(actor.id, conversation.id, conversation.clientAccountId),
    ]);
    return { conversation: this.conversationView(conversation), client, messages: messagesView, notes, unreadCount };
  }

  async markStaffConversationRead(actor: Actor, conversationId: string) {
    this.authorization.requireMessagingStaff(actor);
    const conversation = await this.getConversation(conversationId);
    const readAt = new Date();
    await this.database.db.insert(conversationReads).values({ conversationId, accountId: actor.id, lastReadAt: readAt })
      .onConflictDoUpdate({ target: [conversationReads.conversationId, conversationReads.accountId], set: { lastReadAt: readAt } });
    return { conversationId: conversation.id, readAt: readAt.toISOString() };
  }

  async assignConversation(actor: Actor, conversationId: string, assignedAgentId: string | null) {
    this.authorization.requireMessagingStaff(actor);
    const conversation = await this.getConversation(conversationId);
    if (assignedAgentId) {
      const agent = await this.database.db.select({ id: identityAccounts.id }).from(identityAccounts).innerJoin(accountRoles, and(eq(accountRoles.accountId, identityAccounts.id), isNull(accountRoles.revokedAt))).where(and(eq(identityAccounts.id, assignedAgentId), eq(identityAccounts.kind, 'STAFF'), eq(identityAccounts.status, 'ACTIVE'), inArray(accountRoles.role, ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES']))).limit(1);
      if (!agent[0]) throw new BadRequestException('An active messaging staff account is required');
    }
    const updated = await this.database.db.update(conversations).set({ assignedAgentId, updatedAt: new Date() }).where(eq(conversations.id, conversation.id)).returning();
    if (!updated[0]) throw new NotFoundException('Conversation not found');
    await this.audit.record({ actorAccountId: actor.id, action: assignedAgentId ? 'CONVERSATION_ASSIGNED' : 'CONVERSATION_UNASSIGNED', subjectType: 'conversation', subjectId: conversationId, outcome: 'SUCCESS', metadata: { assignedAgentId } });
    await this.events.publish({ type: 'conversation.updated', conversationId, clientAccountId: conversation.clientAccountId, at: new Date().toISOString() });
    return this.conversationView(updated[0]);
  }

  async setConversationStatus(actor: Actor, conversationId: string, status: typeof conversationStatuses[number]) {
    this.authorization.requireMessagingStaff(actor);
    if (!conversationStatuses.includes(status)) throw new BadRequestException('Unknown conversation status');
    const conversation = await this.getConversation(conversationId);
    const updated = await this.database.db.update(conversations).set({ status, updatedAt: new Date() }).where(eq(conversations.id, conversation.id)).returning();
    if (!updated[0]) throw new NotFoundException('Conversation not found');
    await this.audit.record({ actorAccountId: actor.id, action: 'CONVERSATION_STATUS_CHANGED', subjectType: 'conversation', subjectId: conversationId, outcome: 'SUCCESS', metadata: { from: conversation.status, to: status } });
    await this.events.publish({ type: 'conversation.updated', conversationId, clientAccountId: conversation.clientAccountId, at: new Date().toISOString() });
    return this.conversationView(updated[0]);
  }

  async listConversationNotes(actor: Actor, conversationId: string): Promise<ConversationNoteView[]> {
    this.authorization.requireMessagingStaff(actor);
    await this.getConversation(conversationId);
    const rows = await this.database.db.select({ note: conversationNotes, authorName: identityAccounts.displayName }).from(conversationNotes).innerJoin(identityAccounts, eq(identityAccounts.id, conversationNotes.authorAccountId)).where(eq(conversationNotes.conversationId, conversationId)).orderBy(asc(conversationNotes.createdAt));
    return rows.map((row) => ({ ...row.note, authorName: row.authorName }));
  }

  async addConversationNote(actor: Actor, conversationId: string, body: string) {
    this.authorization.requireMessagingStaff(actor);
    await this.getConversation(conversationId);
    const note = await this.database.db.insert(conversationNotes).values({ id: randomUUID(), conversationId, authorAccountId: actor.id, body: body.trim() }).returning();
    await this.audit.record({ actorAccountId: actor.id, action: 'CONVERSATION_INTERNAL_NOTE_CREATED', subjectType: 'conversation', subjectId: conversationId, outcome: 'SUCCESS' });
    const conversation = await this.getConversation(conversationId);
    await this.events.publish({ type: 'conversation.updated', conversationId, clientAccountId: conversation.clientAccountId, at: new Date().toISOString() });
    return { ...note[0], authorName: actor.displayName };
  }

  async sendOwnMessage(actor: Actor, input: { kind: MessageKind; clientMessageId: string; body?: string; attachmentIds?: string[] }) {
    this.authorization.requireClient(actor);
    const conversation = await this.getOrCreateConversation(actor.id);
    return this.sendMessage(actor, conversation.id, input);
  }

  async sendStaffMessage(actor: Actor, clientAccountId: string, input: { kind: MessageKind; clientMessageId: string; body?: string; attachmentIds?: string[] }) {
    this.authorization.requireMessagingStaff(actor);
    const conversation = await this.getOrCreateConversation(clientAccountId);
    return this.sendMessage(actor, conversation.id, input);
  }

  async uploadOwnAttachment(actor: Actor, mimeType: string, fileName: string, contentBase64: string) {
    this.authorization.requireClient(actor);
    const conversation = await this.getOrCreateConversation(actor.id);
    return this.uploadAttachment(actor, conversation.id, mimeType, fileName, contentBase64);
  }

  async uploadStaffAttachment(actor: Actor, clientAccountId: string, mimeType: string, fileName: string, contentBase64: string) {
    this.authorization.requireMessagingStaff(actor);
    const conversation = await this.getOrCreateConversation(clientAccountId);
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

  private async getClientSummary(accountId: string) {
    const rows = await this.database.db.select({ id: identityAccounts.id, displayName: identityAccounts.displayName, email: identityAccounts.email, phone: identityAccounts.phone, status: identityAccounts.status, city: identityAccounts.city, address: identityAccounts.address })
      .from(identityAccounts)
      .where(and(eq(identityAccounts.id, accountId), eq(identityAccounts.kind, 'CLIENT')))
      .limit(1);
    if (!rows[0]) throw new NotFoundException('Client not found');
    const cases = await this.database.db.select({ id: serviceCases.id, title: serviceCases.title, state: serviceCases.state, appointmentId: serviceCases.appointmentId })
      .from(serviceCases).where(eq(serviceCases.customerAccountId, accountId)).orderBy(desc(serviceCases.updatedAt));
    const caseIds = cases.map((item) => item.id);
    const quotes = caseIds.length === 0 ? [] : await this.database.db.select({ id: serviceQuotes.id, serviceCaseId: serviceQuotes.serviceCaseId, revision: serviceQuotes.revision, status: serviceQuotes.status })
      .from(serviceQuotes).where(inArray(serviceQuotes.serviceCaseId, caseIds)).orderBy(desc(serviceQuotes.issuedAt));
    const appointmentIds = cases.flatMap((item) => item.appointmentId ? [item.appointmentId] : []);
    const appointmentRows = appointmentIds.length === 0 ? [] : await this.database.db.select({ id: appointments.id, state: appointments.state })
      .from(appointments).where(inArray(appointments.id, appointmentIds));
    const warranties = await this.database.db.select({ id: warrantyCases.id, title: warrantyCases.title, status: warrantyCases.status })
      .from(warrantyCases).where(eq(warrantyCases.clientAccountId, accountId)).orderBy(desc(warrantyCases.updatedAt));
    return {
      ...rows[0],
      context: {
        cases: cases.map((item) => ({ id: item.id, label: item.title, status: item.state, href: `/interventions/${item.id}` })),
        appointments: cases.filter((item) => item.appointmentId).map((item) => ({ id: item.appointmentId!, label: item.title, status: appointmentRows.find((appointment) => appointment.id === item.appointmentId)?.state ?? 'INCONNU', href: `/interventions/${item.id}?tab=appointment` })),
        quotes: quotes.map((item) => ({ id: item.id, label: `Devis v${item.revision}`, status: item.status, href: `/interventions/${item.serviceCaseId}?tab=quotes` })),
        warranties: warranties.map((item) => ({ id: item.id, label: item.title, status: item.status, href: '/warranty' })),
      },
    };
  }

  private async unreadCount(actorId: string, conversationId: string, clientAccountId: string) {
    const reads = await this.database.db.select({ lastReadAt: conversationReads.lastReadAt })
      .from(conversationReads)
      .where(and(eq(conversationReads.conversationId, conversationId), eq(conversationReads.accountId, actorId)))
      .limit(1);
    const cutoff = reads[0]?.lastReadAt ?? new Date(0);
    const rows = await this.database.db.select({ id: messages.id })
      .from(messages)
      .where(and(eq(messages.conversationId, conversationId), eq(messages.authorAccountId, clientAccountId), gt(messages.createdAt, cutoff)));
    return rows.length;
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
    await this.events.publish({ type: 'conversation.updated', conversationId, clientAccountId: conversation.clientAccountId, at: new Date().toISOString() });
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
