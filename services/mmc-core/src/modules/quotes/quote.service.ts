import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import {
  auditEvents,
  diagnostics,
  quoteStatuses,
  serviceCases,
  serviceQuotes,
  serviceCatalog,
  serviceRequests,
  serviceStateEvents,
  type Currency,
} from '../../platform/database/schema.js';
import { AuditService } from '../security/audit.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import { OutboxService } from '../outbox/outbox.service.js';
import type { Actor } from '../security/security.types.js';
import type { QuoteLineItem, QuoteView } from './quote.types.js';

@Injectable()
export class QuoteService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  async createDiagnostic(actor: Actor, caseId: string, input: { summary: string; findings: string; recommendedAction: string }) {
    const serviceCase = await this.getCase(caseId);
    this.authorization.requireDiagnosticWrite(actor, serviceCase.assignedTechnicianId);
    if (serviceCase.state !== 'DIAGNOSIS') throw new BadRequestException('A diagnostic can only be created in DIAGNOSIS');
    const latest = await this.database.db.select({ revision: diagnostics.revision }).from(diagnostics).where(eq(diagnostics.serviceCaseId, caseId)).orderBy(desc(diagnostics.revision)).limit(1);
    const revision = (latest[0]?.revision ?? 0) + 1;
    const id = randomUUID();
    await this.database.db.insert(diagnostics).values({ id, serviceCaseId: caseId, revision, ...input, preparedBy: actor.id });
    await this.audit.record({ actorAccountId: actor.id, action: 'DIAGNOSTIC_CREATED', subjectType: 'diagnostic', subjectId: id, outcome: 'SUCCESS', metadata: { serviceCaseId: caseId, revision } });
    return { id, serviceCaseId: caseId, revision, ...input, preparedBy: actor.id };
  }

  async listDiagnostics(actor: Actor, caseId: string) {
    const serviceCase = await this.getCase(caseId);
    this.authorization.requireCaseRead(actor, serviceCase.customerAccountId, serviceCase.assignedTechnicianId);
    return this.database.db.select().from(diagnostics).where(eq(diagnostics.serviceCaseId, caseId)).orderBy(desc(diagnostics.revision));
  }

  async createQuote(actor: Actor, caseId: string, input: { currency: Currency; totalMinor: string; travelFeeMinor?: string; lineItems: QuoteLineItem[]; terms: string; expiresAt?: string }) {
    const serviceCase = await this.getCase(caseId);
    this.authorization.requireQuoteWrite(actor, serviceCase.assignedTechnicianId);
    if (!['DIAGNOSIS', 'QUOTED'].includes(serviceCase.state)) throw new BadRequestException('A quote can only be issued from DIAGNOSIS or QUOTED');
    const latestDiagnostic = await this.database.db.select({ id: diagnostics.id }).from(diagnostics).where(eq(diagnostics.serviceCaseId, caseId)).orderBy(desc(diagnostics.revision)).limit(1);
    if (!latestDiagnostic[0]) throw new BadRequestException('A diagnostic is required before issuing a quote');
    const request = serviceCase.serviceRequestId ? (await this.database.db.select({ id: serviceRequests.id, serviceId: serviceRequests.serviceId }).from(serviceRequests).where(eq(serviceRequests.id, serviceCase.serviceRequestId)).limit(1))[0] : undefined;
    const service = request ? (await this.database.db.select({ id: serviceCatalog.id }).from(serviceCatalog).where(eq(serviceCatalog.id, request.serviceId)).limit(1))[0] : undefined;
    const travelFeeMinor = input.travelFeeMinor ?? '0';
    this.assertMoney(input.totalMinor, input.lineItems, travelFeeMinor);
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : new Date(Date.now() + 24 * 60 * 60 * 1000);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) throw new BadRequestException('Quote expiration must be in the future');

    const id = randomUUID();
    let revision = 0;
    await this.database.db.transaction(async (transaction) => {
      const latest = await transaction.select({ revision: serviceQuotes.revision }).from(serviceQuotes).where(eq(serviceQuotes.serviceCaseId, caseId)).orderBy(desc(serviceQuotes.revision)).limit(1);
      revision = (latest[0]?.revision ?? 0) + 1;
      await transaction.update(serviceQuotes).set({ status: 'SUPERSEDED' }).where(and(eq(serviceQuotes.serviceCaseId, caseId), eq(serviceQuotes.status, 'ISSUED')));
      await transaction.insert(serviceQuotes).values({ id, serviceCaseId: caseId, serviceRequestId: request?.id, serviceId: service?.id, revision, currency: input.currency, travelFeeMinor, totalMinor: input.totalMinor, lineItems: input.lineItems, terms: input.terms, status: 'ISSUED', expiresAt, createdBy: actor.id });
      await this.outbox.enqueueInTransaction(transaction, {
        eventType: 'SERVICE_QUOTE_ISSUED', aggregateType: 'service_quote', aggregateId: id, aggregateVersion: revision,
        payload: { recipientAccountId: serviceCase.customerAccountId, templateKey: 'service_quote_issued', objectReference: id, metadata: { serviceCaseId: caseId, revision, currency: input.currency } },
      });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_QUOTE_ISSUED', subjectType: 'service_quote', subjectId: id, outcome: 'SUCCESS', metadata: { serviceCaseId: caseId, revision, currency: input.currency, totalMinor: input.totalMinor } });
    return this.getQuote(id);
  }

  async listQuotes(actor: Actor, caseId: string): Promise<QuoteView[]> {
    const serviceCase = await this.getCase(caseId);
    this.authorization.requireCaseRead(actor, serviceCase.customerAccountId, serviceCase.assignedTechnicianId);
    const rows = await this.database.db.select().from(serviceQuotes).where(eq(serviceQuotes.serviceCaseId, caseId)).orderBy(desc(serviceQuotes.revision));
    const now = Date.now();
    const views: QuoteView[] = [];
    for (const row of rows) {
      if (row.status === 'ISSUED' && row.expiresAt.getTime() <= now) {
        await this.database.db.update(serviceQuotes).set({ status: 'EXPIRED' }).where(and(eq(serviceQuotes.id, row.id), eq(serviceQuotes.status, 'ISSUED')));
        views.push(this.quoteView({ ...row, status: 'EXPIRED' }));
      } else {
        views.push(this.quoteView(row));
      }
    }
    return views;
  }

  async acceptQuote(actor: Actor, caseId: string, quoteId: string) {
    return this.decideQuote(actor, caseId, quoteId, 'ACCEPTED');
  }

  async declineQuote(actor: Actor, caseId: string, quoteId: string) {
    return this.decideQuote(actor, caseId, quoteId, 'DECLINED');
  }

  private async decideQuote(actor: Actor, caseId: string, quoteId: string, decision: 'ACCEPTED' | 'DECLINED') {
    this.authorization.requireClient(actor);
    const serviceCase = await this.getCase(caseId);
    if (actor.id !== serviceCase.customerAccountId) throw new ForbiddenException('Only the customer can decide this quote');
    const rows = await this.database.db.select().from(serviceQuotes).where(and(eq(serviceQuotes.id, quoteId), eq(serviceQuotes.serviceCaseId, caseId))).limit(1);
    const quote = rows[0];
    if (!quote) throw new NotFoundException('Quote not found');
    const latest = await this.database.db.select({ id: serviceQuotes.id, revision: serviceQuotes.revision }).from(serviceQuotes).where(eq(serviceQuotes.serviceCaseId, caseId)).orderBy(desc(serviceQuotes.revision)).limit(1);
    if (!latest[0] || latest[0].id !== quote.id) throw new ConflictException('Only the latest quote can be decided');
    if (quote.status !== 'ISSUED') throw new ConflictException('Quote is no longer available');
    if (quote.expiresAt.getTime() <= Date.now()) {
      await this.database.db.update(serviceQuotes).set({ status: 'EXPIRED' }).where(and(eq(serviceQuotes.id, quote.id), eq(serviceQuotes.status, 'ISSUED')));
      throw new ConflictException('Quote has expired');
    }
    if (serviceCase.state !== 'QUOTED') throw new BadRequestException('The service case must be QUOTED before customer decision');

    const now = new Date();
    await this.database.db.transaction(async (transaction) => {
      const quoteUpdate = await transaction.update(serviceQuotes).set({ status: decision, acceptedAt: now, decidedBy: actor.id }).where(and(eq(serviceQuotes.id, quote.id), eq(serviceQuotes.status, 'ISSUED')));
      if (quoteUpdate.rowCount !== 1) throw new ConflictException('Quote changed concurrently; reload and retry');
      const caseUpdate = await transaction.update(serviceCases).set({ state: decision === 'ACCEPTED' ? 'APPROVED' : 'DECLINED', revision: serviceCase.revision + 1, updatedAt: now }).where(and(eq(serviceCases.id, caseId), eq(serviceCases.state, 'QUOTED'), eq(serviceCases.revision, serviceCase.revision)));
      if (caseUpdate.rowCount !== 1) throw new ConflictException('Service case changed concurrently; reload and retry');
      if (serviceCase.serviceRequestId) {
        const requestRows = await transaction.select({ id: serviceRequests.id, state: serviceRequests.state, revision: serviceRequests.revision }).from(serviceRequests).where(eq(serviceRequests.id, serviceCase.serviceRequestId)).limit(1);
        const request = requestRows[0];
        const nextState = decision === 'ACCEPTED' ? 'ACCEPTED' : 'DECLINED';
        if (request) {
          const requestUpdate = await transaction.update(serviceRequests).set({ state: nextState, revision: request.revision + 1, updatedAt: now, ...(nextState === 'DECLINED' ? { closedAt: now } : {}) }).where(and(eq(serviceRequests.id, request.id), eq(serviceRequests.revision, request.revision)));
          if (requestUpdate.rowCount !== 1) throw new ConflictException('Service request changed concurrently; reload and retry');
          await this.outbox.enqueueInTransaction(transaction, { eventType: 'SERVICE_REQUEST_STATE_CHANGED', aggregateType: 'service_request', aggregateId: request.id, aggregateVersion: request.revision + 1, payload: { recipientAccountId: serviceCase.customerAccountId, templateKey: 'service_request_state_changed', objectReference: request.id, metadata: { fromState: request.state, toState: nextState } } });
        }
      }
      await transaction.insert(serviceStateEvents).values({ id: randomUUID(), caseId, fromState: 'QUOTED', toState: decision === 'ACCEPTED' ? 'APPROVED' : 'DECLINED', actorAccountId: actor.id, reason: `Quote ${decision.toLowerCase()}`, correlationId: quote.id });
      await this.outbox.enqueueInTransaction(transaction, {
        eventType: `SERVICE_QUOTE_${decision}`, aggregateType: 'service_quote', aggregateId: quote.id, aggregateVersion: quote.revision,
        payload: { recipientAccountId: serviceCase.customerAccountId, templateKey: `service_quote_${decision.toLowerCase()}`, objectReference: quote.id, metadata: { serviceCaseId: caseId, revision: quote.revision } },
      });
      await this.outbox.enqueueInTransaction(transaction, {
        eventType: 'SERVICE_CASE_STATE_CHANGED', aggregateType: 'service_case', aggregateId: caseId, aggregateVersion: serviceCase.revision + 1,
        payload: { recipientAccountId: serviceCase.customerAccountId, templateKey: 'service_case_state_changed', objectReference: caseId, metadata: { fromState: 'QUOTED', toState: decision === 'ACCEPTED' ? 'APPROVED' : 'DECLINED' } },
      });
      await transaction.insert(auditEvents).values({ id: randomUUID(), actorAccountId: actor.id, action: `SERVICE_QUOTE_${decision}`, subjectType: 'service_quote', subjectId: quote.id, outcome: 'SUCCESS', metadata: { serviceCaseId: caseId, revision: quote.revision } });
    });
    return { quote: this.quoteView({ ...quote, status: decision, acceptedAt: now, decidedBy: actor.id }), serviceCase: { id: caseId, state: decision === 'ACCEPTED' ? 'APPROVED' : 'DECLINED' } };
  }

  private async getQuote(quoteId: string) {
    const rows = await this.database.db.select().from(serviceQuotes).where(eq(serviceQuotes.id, quoteId)).limit(1);
    if (!rows[0]) throw new NotFoundException('Quote not found');
    return this.quoteView(rows[0]);
  }

  private async getCase(caseId: string) {
    const rows = await this.database.db.select().from(serviceCases).where(eq(serviceCases.id, caseId)).limit(1);
    if (!rows[0]) throw new NotFoundException('Service case not found');
    return rows[0];
  }

  private assertMoney(totalMinor: string, lineItems: QuoteLineItem[], travelFeeMinor = '0'): void {
    if (!/^(0|[1-9]\d*)$/.test(totalMinor)) throw new BadRequestException('totalMinor must be a non-negative integer string');
    try {
      if (!/^(0|[1-9]\d*)$/.test(travelFeeMinor)) throw new Error('invalid travel fee');
      const sum = lineItems.reduce((total, item) => {
        if (!/^(0|[1-9]\d*)$/.test(item.amountMinor)) throw new Error('invalid line amount');
        return total + BigInt(item.amountMinor);
      }, 0n);
      if (sum + BigInt(travelFeeMinor) !== BigInt(totalMinor)) throw new Error('sum mismatch');
    } catch {
      throw new BadRequestException('Quote line amounts must sum exactly to totalMinor');
    }
  }

  private quoteView(row: typeof serviceQuotes.$inferSelect): QuoteView {
    return { ...row, currency: this.value(['USD', 'CDF'] as const, row.currency, 'currency'), status: this.value(quoteStatuses, row.status, 'quote status') };
  }

  private value<const T extends readonly string[]>(values: T, value: string, label: string): T[number] {
    if ((values as readonly string[]).includes(value)) return value as T[number];
    throw new Error(`Invalid ${label} stored in database`);
  }
}
