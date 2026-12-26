import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { count, asc, eq } from 'drizzle-orm';
import { DatabaseService } from '../../platform/database/database.service.js';
import { outboxEvents } from '../../platform/database/schema.js';
import { AuthGuard } from '../security/auth.guard.js';
import { AuthorizationService } from '../security/authorization.service.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';

@Controller('v1/staff/outbox')
@UseGuards(AuthGuard)
export class OutboxAdminController {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
  ) {}

  @Get('status')
  async status(@CurrentActor() actor: Actor) {
    this.authorization.requireRole(actor, ['ADMIN', 'SUPER_ADMIN']);
    const grouped = await this.database.db.select({ status: outboxEvents.status, count: count() }).from(outboxEvents).groupBy(outboxEvents.status);
    const oldestPending = await this.database.db.select({ createdAt: outboxEvents.createdAt }).from(outboxEvents).where(eq(outboxEvents.status, 'PENDING')).orderBy(asc(outboxEvents.createdAt)).limit(1);
    return { statuses: Object.fromEntries(grouped.map((row) => [row.status, row.count])), oldestPendingAt: oldestPending[0]?.createdAt ?? null };
  }
}
