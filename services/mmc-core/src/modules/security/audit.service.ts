import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import { auditEvents } from '../../platform/database/schema.js';

@Injectable()
export class AuditService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async record(input: {
    actorAccountId?: string;
    action: string;
    subjectType: string;
    subjectId?: string;
    outcome: 'SUCCESS' | 'DENIED' | 'FAILURE';
    correlationId?: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await this.database.db.insert(auditEvents).values({
      id: randomUUID(),
      actorAccountId: input.actorAccountId,
      action: input.action,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      outcome: input.outcome,
      correlationId: input.correlationId,
      metadata: input.metadata ?? null,
    });
  }
}
