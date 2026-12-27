import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import { identityAccounts, notificationChannels, notificationDeliveries, notifications } from '../../platform/database/schema.js';
import type { Actor } from '../security/security.types.js';
import { SmtpNotificationAdapter } from './smtp-notification.adapter.js';
import type { ClaimedOutboxEvent } from './outbox.types.js';
import { WhatsAppBusinessAdapter } from './whatsapp-business.adapter.js';

@Injectable()
export class NotificationService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(SmtpNotificationAdapter) private readonly smtp: SmtpNotificationAdapter,
    @Inject(WhatsAppBusinessAdapter) private readonly whatsapp: WhatsAppBusinessAdapter,
  ) {}

  async dispatch(event: ClaimedOutboxEvent): Promise<void> {
    const recipientAccountId = event.payload.recipientAccountId;
    const templateKey = event.payload.templateKey;
    if (typeof recipientAccountId !== 'string' || typeof templateKey !== 'string') return;
    const objectReference = typeof event.payload.objectReference === 'string' ? event.payload.objectReference : event.aggregateId;
    const metadata = event.payload.metadata && typeof event.payload.metadata === 'object' ? event.payload.metadata as Record<string, unknown> : {};
    const requestedChannels = event.payload.deliveryChannels;
    const channels = requestedChannels === undefined
      ? ['IN_APP'] as const
      : this.parseChannels(requestedChannels);
    const contact = channels.some((channel) => channel !== 'IN_APP')
      ? (await this.database.db.select({ email: identityAccounts.email, phone: identityAccounts.phone }).from(identityAccounts).where(eq(identityAccounts.id, recipientAccountId)).limit(1))[0]
      : undefined;
    if (channels.includes('IN_APP')) {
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
    for (const channel of channels) {
      if (channel === 'IN_APP') continue;
      await this.dispatchExternal(channel, event, recipientAccountId, templateKey, objectReference, contact?.email ?? undefined, contact?.phone ?? undefined);
    }
  }

  private parseChannels(value: unknown): Array<typeof notificationChannels[number]> {
    if (!Array.isArray(value) || value.length === 0) throw new Error('deliveryChannels must be a non-empty array');
    const channels = [...new Set(value)];
    if (channels.some((channel) => typeof channel !== 'string' || !notificationChannels.includes(channel as typeof notificationChannels[number]))) {
      throw new Error('deliveryChannels contains an unsupported channel');
    }
    return channels as Array<typeof notificationChannels[number]>;
  }

  private async dispatchExternal(
    channel: Exclude<typeof notificationChannels[number], 'IN_APP'>,
    event: ClaimedOutboxEvent,
    accountId: string,
    templateKey: string,
    objectReference: string,
    recipientEmail: string | undefined,
    recipientPhone: string | undefined,
  ): Promise<void> {
    const existing = (await this.database.db.select().from(notificationDeliveries).where(and(
      eq(notificationDeliveries.sourceEventId, event.id),
      eq(notificationDeliveries.accountId, accountId),
      eq(notificationDeliveries.channel, channel),
    )).limit(1))[0];
    const deliveryId = existing?.id ?? randomUUID();
    if (!existing) {
      await this.database.db.insert(notificationDeliveries).values({ id: deliveryId, sourceEventId: event.id, accountId, channel, status: 'PENDING' }).onConflictDoNothing({ target: [notificationDeliveries.sourceEventId, notificationDeliveries.accountId, notificationDeliveries.channel] });
    }
    const delivery = (await this.database.db.select().from(notificationDeliveries).where(eq(notificationDeliveries.id, deliveryId)).limit(1))[0];
    if (!delivery) throw new Error('Notification delivery ledger row was not created');
    if (delivery.status === 'DELIVERED') return;
    await this.database.db.update(notificationDeliveries).set({ status: 'PROCESSING', attempts: sql`${notificationDeliveries.attempts} + 1`, updatedAt: new Date(), lastError: null }).where(eq(notificationDeliveries.id, delivery.id));
    const metadata = event.payload.metadata && typeof event.payload.metadata === 'object' ? event.payload.metadata as Record<string, unknown> : {};
    const adapter = channel === 'EMAIL' ? this.smtp : this.whatsapp;
    try {
      const message = {
        eventId: event.id,
        accountId,
        templateKey,
        objectReference,
        emailSubject: typeof event.payload.emailSubject === 'string' ? event.payload.emailSubject : `MMC — ${templateKey}`,
        emailBody: typeof event.payload.emailBody === 'string' ? event.payload.emailBody : `Notification MMC : ${templateKey}\nRéférence : ${objectReference}`,
        whatsappLanguageCode: typeof event.payload.whatsappLanguageCode === 'string' ? event.payload.whatsappLanguageCode : 'fr',
        whatsappParameters: Array.isArray(metadata.whatsappParameters) ? metadata.whatsappParameters.filter((item): item is string => typeof item === 'string') : [],
        ...(recipientEmail ? { recipientEmail } : {}),
        ...(recipientPhone ? { recipientPhone } : {}),
        ...(typeof event.payload.whatsappTemplateName === 'string' ? { whatsappTemplateName: event.payload.whatsappTemplateName } : {}),
      };
      const result = await adapter.send(message);
      await this.database.db.update(notificationDeliveries).set({ status: 'DELIVERED', providerMessageId: result.providerMessageId ?? null, deliveredAt: new Date(), updatedAt: new Date(), lastError: null }).where(eq(notificationDeliveries.id, delivery.id));
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 240) : 'Unknown notification delivery failure';
      await this.database.db.update(notificationDeliveries).set({ status: 'FAILED', lastError: message, updatedAt: new Date() }).where(eq(notificationDeliveries.id, delivery.id));
      throw error;
    }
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
