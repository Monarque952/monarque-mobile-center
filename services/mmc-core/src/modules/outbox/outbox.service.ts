import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService, type MmcTransaction } from '../../platform/database/database.service.js';
import { outboxEvents } from '../../platform/database/schema.js';
import type { OutboxEventInput } from './outbox.types.js';

@Injectable()
export class OutboxService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async enqueueInTransaction(transaction: MmcTransaction, input: OutboxEventInput): Promise<string> {
    const id = randomUUID();
    await transaction.insert(outboxEvents).values({ id, ...input, status: 'PENDING' }).onConflictDoNothing({ target: [outboxEvents.aggregateType, outboxEvents.aggregateId, outboxEvents.aggregateVersion] });
    return id;
  }

  async enqueue(input: OutboxEventInput): Promise<string> {
    return this.database.db.transaction((transaction) => this.enqueueInTransaction(transaction, input));
  }
}
