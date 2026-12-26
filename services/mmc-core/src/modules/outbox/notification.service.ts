import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import { notifications } from '../../platform/database/schema.js';
import type { Actor } from '../security/security.types.js';
import type { ClaimedOutboxEvent } from './outbox.types.js';

@Injectable()
export class NotificationService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async dispatch(event: ClaimedOutboxEvent): Promise<void> {
    const recipientAccountId = event.payload.recipientAccountId;
    const templateKey = event.payload.templateKey;
    if (typeof recipientAccountId !== 'string' || typeof templateKey !== 'string') return;
    const objectReference = typeof event.payload.objectReference === 'string' ? event.payload.objectReference : event.aggregateId;
    const metadata = event.payload.metadata && typeof event.payload.metadata === 'object' ? event.payload.metadata as Record<string, unknown> : {};
    await this.database.db.insert(notifications).values({
      id: randomUUID(),
      accountId: recipientAccountId,
      sourceEventId: event.id,
      templateKey,
      objectReference,
      channel: 'IN_APP',
      status: 'UNREAD',
      payload: metadata,
    }).onConflictDoNothing({ target: [notifications.sourceEventId, notifications.accountId, notifications.channel] });
  }

  async list(actor: Actor) {
    return this.database.db.select().from(notifications).where(eq(notifications.accountId, actor.id)).orderBy(desc(notifications.createdAt));
  }

  async markRead(actor: Actor, notificationId: string) {
    const result = await this.database.db.update(notifications).set({ status: 'READ', readAt: new Date() }).where(and(eq(notifications.id, notificationId), eq(notifications.accountId, actor.id)));
    if (result.rowCount === 0) throw new NotFoundException('Notification not found');
    return { id: notificationId, status: 'READ' };
  }
}
