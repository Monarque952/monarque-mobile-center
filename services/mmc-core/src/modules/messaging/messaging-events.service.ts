import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Observable, type Subscriber } from 'rxjs';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../../platform/database/database.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import type { Actor } from '../security/security.types.js';

export interface MessagingEvent {
  type: 'conversation.updated';
  conversationId: string;
  clientAccountId: string;
  at: string;
}

type EventFilter = (event: MessagingEvent) => boolean;

const channel = 'mmc_messaging_events';

@Injectable()
export class MessagingEventsService implements OnModuleDestroy {
  private listener: PoolClient | null = null;
  private listenerPromise: Promise<void> | null = null;
  private readonly subscribers = new Set<{ filter: EventFilter; subscriber: Subscriber<{ type: string; data: MessagingEvent }> }>();

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
  ) {}

  staffStream(actor: Actor): Observable<{ type: string; data: MessagingEvent }> {
    this.authorization.requireMessagingStaff(actor);
    return this.createStream(() => true);
  }

  clientStream(actor: Actor): Observable<{ type: string; data: MessagingEvent }> {
    this.authorization.requireClient(actor);
    return this.createStream((event) => event.clientAccountId === actor.id);
  }

  async publish(event: MessagingEvent): Promise<void> {
    try {
      await this.database.notify(channel, JSON.stringify(event));
    } catch {
      // Realtime delivery is an optimization. A transient LISTEN/NOTIFY
      // failure must never turn a committed message or assignment into a
      // false HTTP failure; clients retain the polling fallback.
    }
  }

  private createStream(filter: EventFilter): Observable<{ type: string; data: MessagingEvent }> {
    return new Observable((subscriber) => {
      const registration = { filter, subscriber };
      let closed = false;
      this.subscribers.add(registration);
      subscriber.next({
        type: 'ready',
        data: { type: 'conversation.updated', conversationId: '', clientAccountId: '', at: new Date().toISOString() },
      });
      void this.ensureListener().catch((error: unknown) => {
        if (!closed) subscriber.error(error);
      });
      const heartbeat = setInterval(() => subscriber.next({
        type: 'heartbeat',
        data: { type: 'conversation.updated', conversationId: '', clientAccountId: '', at: new Date().toISOString() },
      }), 25_000);
      return () => {
        closed = true;
        clearInterval(heartbeat);
        this.subscribers.delete(registration);
      };
    });
  }

  private async ensureListener(): Promise<void> {
    if (this.listener) return;
    if (this.listenerPromise) return this.listenerPromise;
    this.listenerPromise = (async () => {
      const listener = await this.database.connectListener();
      await listener.query(`LISTEN ${channel}`);
      listener.on('notification', (message) => {
        if (!message.payload) return;
        let event: MessagingEvent;
        try {
          event = JSON.parse(message.payload) as MessagingEvent;
        } catch {
          return;
        }
        for (const registration of this.subscribers) {
          if (registration.filter(event)) registration.subscriber.next({ type: event.type, data: event });
        }
      });
      this.listener = listener;
    })().finally(() => {
      this.listenerPromise = null;
    });
    return this.listenerPromise;
  }

  async onModuleDestroy(): Promise<void> {
    await this.listener?.query(`UNLISTEN ${channel}`).catch(() => undefined);
    this.listener?.release();
    this.listener = null;
  }
}
