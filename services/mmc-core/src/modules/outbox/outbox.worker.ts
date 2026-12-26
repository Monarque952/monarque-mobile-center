import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../platform/database/database.service.js';
import { outboxEvents } from '../../platform/database/schema.js';
import { NotificationService } from './notification.service.js';
import type { ClaimedOutboxEvent } from './outbox.types.js';

@Injectable()
export class OutboxWorker implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | undefined;

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(NotificationService) private readonly notifications: NotificationService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    if (this.config.get<string>('OUTBOX_WORKER_ENABLED') !== 'true') return;
    const intervalMs = Number(this.config.get<string>('OUTBOX_WORKER_INTERVAL_MS') ?? 5000);
    this.timer = setInterval(() => { void this.processOnce(); }, Number.isFinite(intervalMs) && intervalMs >= 250 ? intervalMs : 5000);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async processOnce(limit = 50): Promise<{ claimed: number; delivered: number; failed: number }> {
    const events = await this.claim(limit);
    let delivered = 0;
    let failed = 0;
    for (const event of events) {
      try {
        await this.notifications.dispatch(event);
        await this.database.db.update(outboxEvents).set({ status: 'DELIVERED', deliveredAt: new Date(), lockedAt: null, lastError: null }).where(sql`id = ${event.id}`);
        delivered += 1;
      } catch (error) {
        await this.fail(event, error);
        failed += 1;
      }
    }
    return { claimed: events.length, delivered, failed };
  }

  private async claim(limit: number): Promise<ClaimedOutboxEvent[]> {
    const result = await this.database.db.execute(sql`
      WITH candidates AS (
        SELECT id
        FROM mmc.outbox_events
        WHERE available_at <= now()
          AND (status = 'PENDING' OR (status = 'PROCESSING' AND locked_at < now() - interval '5 minutes'))
        ORDER BY created_at, id
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      UPDATE mmc.outbox_events AS events
      SET status = 'PROCESSING', locked_at = now(), attempts = events.attempts + 1
      FROM candidates
      WHERE events.id = candidates.id
      RETURNING events.id, events.event_type, events.aggregate_type, events.aggregate_id,
        events.aggregate_version, events.payload, events.status, events.attempts, events.correlation_id
    `);
    return result.rows as unknown as ClaimedOutboxEvent[];
  }

  private async fail(event: ClaimedOutboxEvent, error: unknown): Promise<void> {
    const maxAttempts = Number(this.config.get<string>('OUTBOX_MAX_ATTEMPTS') ?? 5);
    const safeMaxAttempts = Number.isFinite(maxAttempts) && maxAttempts > 0 ? Math.floor(maxAttempts) : 5;
    const message = error instanceof Error ? error.message.slice(0, 240) : 'Unknown outbox failure';
    const dead = event.attempts >= safeMaxAttempts;
    const nextAttempt = new Date(Date.now() + Math.min(300, 2 ** Math.min(event.attempts, 8)) * 1000);
    await this.database.db.update(outboxEvents).set({ status: dead ? 'DEAD' : 'PENDING', availableAt: nextAttempt, lockedAt: null, lastError: message }).where(sql`id = ${event.id}`);
  }
}
