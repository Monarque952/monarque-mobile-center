import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import { callbackRequestChannels, callbackRequestStatuses, callbackRequests, serviceCases, serviceFeedback, serviceRequests, type ServiceCaseState } from '../../platform/database/schema.js';
import { AuditService } from '../security/audit.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import type { Actor } from '../security/security.types.js';
import { OutboxService } from '../outbox/outbox.service.js';

const completedStates: ServiceCaseState[] = ['RETURNED', 'CLOSED'];
const staffRoles = ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'] as const;

@Injectable()
export class EngagementService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  async createCallback(actor: Actor, input: { serviceRequestId?: string; reason: string; preferredChannel: (typeof callbackRequestChannels)[number] }) {
    this.authorization.requireClient(actor);
    if (input.serviceRequestId) {
      const request = await this.database.db.select({ id: serviceRequests.id, customerAccountId: serviceRequests.customerAccountId }).from(serviceRequests).where(eq(serviceRequests.id, input.serviceRequestId)).limit(1);
      if (!request[0] || request[0].customerAccountId !== actor.id) throw new NotFoundException('Service request not found');
    }
    const id = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(callbackRequests).values({ id, customerAccountId: actor.id, serviceRequestId: input.serviceRequestId, reason: input.reason.trim(), preferredChannel: input.preferredChannel, status: 'OPEN' });
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'CALLBACK_REQUESTED', aggregateType: 'callback_request', aggregateId: id, aggregateVersion: 1, payload: { recipientAccountId: actor.id, templateKey: 'callback_request_received', objectReference: id } });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'CALLBACK_REQUEST_CREATED', subjectType: 'callback_request', subjectId: id, outcome: 'SUCCESS' });
    return this.getCallback(actor, id);
  }

  async listCallbacks(actor: Actor) {
    const rows = this.isStaff(actor)
      ? await this.database.db.select().from(callbackRequests).orderBy(asc(callbackRequests.createdAt))
      : await this.database.db.select().from(callbackRequests).where(eq(callbackRequests.customerAccountId, actor.id)).orderBy(asc(callbackRequests.createdAt));
    return rows;
  }

  async getCallback(actor: Actor, id: string) {
    const rows = await this.database.db.select().from(callbackRequests).where(eq(callbackRequests.id, id)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Callback request not found');
    if (row.customerAccountId !== actor.id && !this.isStaff(actor)) throw new ForbiddenException('Callback request access denied');
    return row;
  }

  async resolveCallback(actor: Actor, id: string, status: (typeof callbackRequestStatuses)[number]) {
    if (!this.isStaff(actor)) throw new ForbiddenException('Callback request resolution requires staff access');
    if (status === 'OPEN') throw new BadRequestException('A callback request cannot be reopened through this endpoint');
    const row = await this.getCallback(actor, id);
    if (row.status === 'COMPLETED' || row.status === 'CANCELLED') throw new ConflictException('Callback request is already closed');
    const now = new Date();
    const updated = await this.database.db.update(callbackRequests).set({ status, handledBy: actor.id, handledAt: status === 'COMPLETED' || status === 'CANCELLED' ? now : row.handledAt, updatedAt: now }).where(and(eq(callbackRequests.id, id), eq(callbackRequests.status, row.status))).returning();
    if (!updated[0]) throw new ConflictException('Callback request changed concurrently; reload and retry');
    await this.audit.record({ actorAccountId: actor.id, action: `CALLBACK_REQUEST_${status}`, subjectType: 'callback_request', subjectId: id, outcome: 'SUCCESS' });
    return updated[0];
  }

  async createFeedback(actor: Actor, serviceCaseId: string, input: { rating: number; comment?: string }) {
    this.authorization.requireClient(actor);
    const cases = await this.database.db.select({ id: serviceCases.id, customerAccountId: serviceCases.customerAccountId, state: serviceCases.state }).from(serviceCases).where(eq(serviceCases.id, serviceCaseId)).limit(1);
    const serviceCase = cases[0];
    if (!serviceCase || serviceCase.customerAccountId !== actor.id) throw new NotFoundException('Service case not found');
    if (!completedStates.includes(serviceCase.state as ServiceCaseState)) throw new BadRequestException('Feedback is available only after the service has been returned');
    const existing = await this.database.db.select({ id: serviceFeedback.id }).from(serviceFeedback).where(eq(serviceFeedback.serviceCaseId, serviceCaseId)).limit(1);
    if (existing[0]) throw new ConflictException('Feedback already submitted for this service');
    const id = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(serviceFeedback).values({ id, customerAccountId: actor.id, serviceCaseId, rating: input.rating, comment: input.comment?.trim() || null });
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'SERVICE_FEEDBACK_SUBMITTED', aggregateType: 'service_feedback', aggregateId: id, aggregateVersion: 1, payload: { recipientAccountId: actor.id, templateKey: 'service_feedback_received', objectReference: serviceCaseId } });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_FEEDBACK_CREATED', subjectType: 'service_feedback', subjectId: id, outcome: 'SUCCESS' });
    return (await this.database.db.select().from(serviceFeedback).where(eq(serviceFeedback.id, id)).limit(1))[0];
  }

  async getFeedback(actor: Actor, serviceCaseId: string) {
    const cases = await this.database.db.select({ customerAccountId: serviceCases.customerAccountId }).from(serviceCases).where(eq(serviceCases.id, serviceCaseId)).limit(1);
    if (!cases[0]) throw new NotFoundException('Service case not found');
    if (cases[0].customerAccountId !== actor.id && !this.isStaff(actor)) throw new ForbiddenException('Feedback access denied');
    return (await this.database.db.select().from(serviceFeedback).where(eq(serviceFeedback.serviceCaseId, serviceCaseId)).limit(1))[0] ?? null;
  }

  private isStaff(actor: Actor) { return actor.roles.some((role) => (staffRoles as readonly string[]).includes(role)); }
}
