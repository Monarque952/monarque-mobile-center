import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import {
  accountRoles,
  identityAccounts,
  serviceCases,
  warrantyCaseStates,
  warrantyCases,
  warrantyEligibilityStatuses,
  warrantyResolutionStatuses,
  warrantyResolutionTypes,
  warrantyResolutions,
  warrantyStateEvents,
  type WarrantyCaseState,
  type WarrantyResolutionType,
} from '../../platform/database/schema.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { AuditService } from '../security/audit.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import type { Actor } from '../security/security.types.js';
import type { ResolutionView, WarrantyCaseView } from './warranty.types.js';

const allowedTransitions: Record<WarrantyCaseState, WarrantyCaseState[]> = {
  OPENED: ['TRIAGE'],
  TRIAGE: ['EVIDENCE_REQUIRED', 'IN_REVIEW'],
  EVIDENCE_REQUIRED: ['IN_REVIEW'],
  IN_REVIEW: ['RESOLUTION_OFFERED'],
  RESOLUTION_OFFERED: ['CONTESTED'],
  APPROVED: ['EXECUTING'],
  EXECUTING: ['RESOLVED'],
  RESOLVED: ['CLOSED'],
  CLOSED: [],
  CONTESTED: ['IN_REVIEW'],
};

@Injectable()
export class WarrantyService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  async create(actor: Actor, input: { serviceCaseId?: string; externalOrderId?: string; title: string; description: string; evidenceRef?: string }): Promise<WarrantyCaseView> {
    this.authorization.requireClient(actor);
    const hasServiceCase = Boolean(input.serviceCaseId);
    const hasExternalOrder = Boolean(input.externalOrderId);
    if (hasServiceCase === hasExternalOrder) throw new BadRequestException('Exactly one serviceCaseId or externalOrderId is required');
    if (input.serviceCaseId) {
      const rows = await this.database.db.select({ id: serviceCases.id, clientAccountId: serviceCases.customerAccountId, state: serviceCases.state }).from(serviceCases).where(eq(serviceCases.id, input.serviceCaseId)).limit(1);
      if (!rows[0] || rows[0].clientAccountId !== actor.id) throw new NotFoundException('Service case not found');
      if (!['RETURNED', 'CLOSED'].includes(rows[0].state)) throw new BadRequestException('A SAV case requires a returned or closed service');
    }
    const id = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(warrantyCases).values({ id, clientAccountId: actor.id, serviceCaseId: input.serviceCaseId, externalOrderId: input.externalOrderId, title: input.title, description: input.description, status: 'OPENED', eligibilityStatus: 'UNASSESSED' });
      await transaction.insert(warrantyStateEvents).values({ id: randomUUID(), warrantyCaseId: id, fromState: null, toState: 'OPENED', actorAccountId: actor.id, evidenceRef: input.evidenceRef?.trim() });
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'WARRANTY_CASE_OPENED', aggregateType: 'warranty_case', aggregateId: id, aggregateVersion: 1, payload: { recipientAccountId: actor.id, templateKey: 'warranty_case_opened', objectReference: id, metadata: { origin: input.serviceCaseId ? 'SERVICE_CASE' : 'EXTERNAL_ORDER' } } });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'WARRANTY_CASE_OPENED', subjectType: 'warranty_case', subjectId: id, outcome: 'SUCCESS' });
    return this.getForActor(actor, id);
  }

  async list(actor: Actor): Promise<WarrantyCaseView[]> {
    const rows = actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role))
      ? await this.database.db.select().from(warrantyCases)
      : actor.roles.includes('TECHNICIAN')
        ? await this.database.db.select().from(warrantyCases).where(eq(warrantyCases.assignedAgentId, actor.id))
        : await this.database.db.select().from(warrantyCases).where(eq(warrantyCases.clientAccountId, actor.id));
    return rows.map((row) => this.caseView(row));
  }

  async getForActor(actor: Actor, caseId: string): Promise<WarrantyCaseView> {
    const row = await this.getCase(caseId);
    this.authorization.requireWarrantyRead(actor, row.clientAccountId, row.assignedAgentId);
    return this.caseView(row);
  }

  async assign(actor: Actor, caseId: string, staffAccountId: string): Promise<WarrantyCaseView> {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN'].includes(role))) throw new ForbiddenException('Warranty assignment requires an administrator');
    const staff = await this.database.db.select({ id: identityAccounts.id, kind: identityAccounts.kind, status: identityAccounts.status }).from(identityAccounts).where(eq(identityAccounts.id, staffAccountId)).limit(1);
    if (!staff[0] || staff[0].kind !== 'STAFF' || staff[0].status !== 'ACTIVE') throw new BadRequestException('Staff account is not active');
    const role = await this.database.db.select({ role: accountRoles.role }).from(accountRoles).where(and(eq(accountRoles.accountId, staffAccountId), isNull(accountRoles.revokedAt))).limit(1);
    if (!role[0] || !['SUPPORT', 'SALES', 'TECHNICIAN'].includes(role[0].role)) throw new BadRequestException('Account is not eligible for warranty assignment');
    const result = await this.database.db.update(warrantyCases).set({ assignedAgentId: staffAccountId, updatedAt: new Date() }).where(eq(warrantyCases.id, caseId));
    if (result.rowCount === 0) throw new NotFoundException('Warranty case not found');
    await this.audit.record({ actorAccountId: actor.id, action: 'WARRANTY_CASE_ASSIGNED', subjectType: 'warranty_case', subjectId: caseId, outcome: 'SUCCESS', metadata: { staffAccountId } });
    return this.getForActor(actor, caseId);
  }

  async transition(actor: Actor, caseId: string, input: { toState: WarrantyCaseState; reason?: string; evidenceRef?: string; correlationId?: string }): Promise<WarrantyCaseView> {
    this.authorization.requireWarrantyStaff(actor);
    const row = await this.getCase(caseId);
    const current = this.value(warrantyCaseStates, row.status, 'warranty state');
    if (!allowedTransitions[current].includes(input.toState)) throw new BadRequestException(`Transition ${current} -> ${input.toState} is not allowed`);
    if (input.toState === 'RESOLUTION_OFFERED') {
      const offered = await this.database.db.select({ id: warrantyResolutions.id }).from(warrantyResolutions).where(and(eq(warrantyResolutions.warrantyCaseId, caseId), eq(warrantyResolutions.status, 'OFFERED'))).orderBy(desc(warrantyResolutions.revision)).limit(1);
      if (!offered[0]) throw new BadRequestException('An offered resolution is required');
    }
    if (input.toState === 'IN_REVIEW' && current === 'EVIDENCE_REQUIRED' && !input.evidenceRef) throw new BadRequestException('Evidence reference is required');
    if (input.toState === 'RESOLVED' && !input.evidenceRef) throw new BadRequestException('Resolution evidence is required');
    if (input.toState === 'CLOSED' && !input.reason) throw new BadRequestException('Closure reason is required');
    await this.applyTransition(actor, row, input.toState, input.reason, input.evidenceRef, input.correlationId);
    return this.getForActor(actor, caseId);
  }

  async createResolution(actor: Actor, caseId: string, input: { resolutionType: WarrantyResolutionType; description: string }): Promise<ResolutionView> {
    this.authorization.requireWarrantyStaff(actor);
    const row = await this.getCase(caseId);
    if (row.status !== 'IN_REVIEW') throw new BadRequestException('Resolution can only be offered during IN_REVIEW');
    const latest = await this.database.db.select({ revision: warrantyResolutions.revision }).from(warrantyResolutions).where(eq(warrantyResolutions.warrantyCaseId, caseId)).orderBy(desc(warrantyResolutions.revision)).limit(1);
    const revision = (latest[0]?.revision ?? 0) + 1;
    const id = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.update(warrantyResolutions).set({ status: 'SUPERSEDED' }).where(and(eq(warrantyResolutions.warrantyCaseId, caseId), eq(warrantyResolutions.status, 'OFFERED')));
      await transaction.insert(warrantyResolutions).values({ id, warrantyCaseId: caseId, revision, resolutionType: input.resolutionType, description: input.description, status: 'OFFERED', createdBy: actor.id });
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'WARRANTY_RESOLUTION_OFFERED', aggregateType: 'warranty_resolution', aggregateId: id, aggregateVersion: revision, payload: { recipientAccountId: row.clientAccountId, templateKey: 'warranty_resolution_offered', objectReference: id, metadata: { warrantyCaseId: caseId, revision } } });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'WARRANTY_RESOLUTION_OFFERED', subjectType: 'warranty_resolution', subjectId: id, outcome: 'SUCCESS', metadata: { warrantyCaseId: caseId, revision, resolutionType: input.resolutionType } });
    return this.getResolution(id);
  }

  async listResolutions(actor: Actor, caseId: string): Promise<ResolutionView[]> {
    const row = await this.getCase(caseId);
    this.authorization.requireWarrantyRead(actor, row.clientAccountId, row.assignedAgentId);
    const rows = await this.database.db.select().from(warrantyResolutions).where(eq(warrantyResolutions.warrantyCaseId, caseId)).orderBy(desc(warrantyResolutions.revision));
    return rows.map((resolution) => this.resolutionView(resolution));
  }

  async acceptResolution(actor: Actor, caseId: string, resolutionId: string) {
    return this.decideResolution(actor, caseId, resolutionId, 'ACCEPTED');
  }

  async declineResolution(actor: Actor, caseId: string, resolutionId: string) {
    return this.decideResolution(actor, caseId, resolutionId, 'DECLINED');
  }

  private async decideResolution(actor: Actor, caseId: string, resolutionId: string, decision: 'ACCEPTED' | 'DECLINED') {
    const row = await this.getCase(caseId);
    if (actor.id !== row.clientAccountId) throw new ForbiddenException('Only the client can decide a resolution');
    if (row.status !== 'RESOLUTION_OFFERED') throw new BadRequestException('The warranty case must have an offered resolution');
    const resolutionRows = await this.database.db.select().from(warrantyResolutions).where(and(eq(warrantyResolutions.id, resolutionId), eq(warrantyResolutions.warrantyCaseId, caseId))).limit(1);
    const resolution = resolutionRows[0];
    if (!resolution) throw new NotFoundException('Resolution not found');
    const latest = await this.database.db.select({ id: warrantyResolutions.id }).from(warrantyResolutions).where(eq(warrantyResolutions.warrantyCaseId, caseId)).orderBy(desc(warrantyResolutions.revision)).limit(1);
    if (!latest[0] || latest[0].id !== resolution.id) throw new ConflictException('Only the latest resolution can be decided');
    if (resolution.status !== 'OFFERED') throw new ConflictException('Resolution is no longer available');
    const now = new Date();
    const nextState = decision === 'ACCEPTED' ? 'APPROVED' : 'CONTESTED';
    await this.database.db.transaction(async (transaction) => {
      const resolutionUpdate = await transaction.update(warrantyResolutions).set({ status: decision, decidedBy: actor.id, decidedAt: now }).where(and(eq(warrantyResolutions.id, resolutionId), eq(warrantyResolutions.status, 'OFFERED')));
      if (resolutionUpdate.rowCount !== 1) throw new ConflictException('Resolution changed concurrently; reload and retry');
      const caseUpdate = await transaction.update(warrantyCases).set({ status: nextState, revision: row.revision + 1, updatedAt: now }).where(and(eq(warrantyCases.id, caseId), eq(warrantyCases.status, 'RESOLUTION_OFFERED'), eq(warrantyCases.revision, row.revision)));
      if (caseUpdate.rowCount !== 1) throw new ConflictException('Warranty case changed concurrently; reload and retry');
      await transaction.insert(warrantyStateEvents).values({ id: randomUUID(), warrantyCaseId: caseId, fromState: 'RESOLUTION_OFFERED', toState: nextState, actorAccountId: actor.id, reason: `Resolution ${decision.toLowerCase()}`, correlationId: resolutionId });
      await this.outbox.enqueueInTransaction(transaction, { eventType: `WARRANTY_RESOLUTION_${decision}`, aggregateType: 'warranty_resolution', aggregateId: resolutionId, aggregateVersion: resolution.revision, payload: { recipientAccountId: row.clientAccountId, templateKey: `warranty_resolution_${decision.toLowerCase()}`, objectReference: resolutionId, metadata: { warrantyCaseId: caseId, revision: resolution.revision } } });
    });
    await this.audit.record({ actorAccountId: actor.id, action: `WARRANTY_RESOLUTION_${decision}`, subjectType: 'warranty_resolution', subjectId: resolutionId, outcome: 'SUCCESS' });
    return { resolution: this.resolutionView({ ...resolution, status: decision, decidedBy: actor.id, decidedAt: now }), warrantyCase: { id: caseId, status: nextState } };
  }

  private async applyTransition(actor: Actor, row: typeof warrantyCases.$inferSelect, toState: WarrantyCaseState, reason?: string, evidenceRef?: string, correlationId?: string): Promise<void> {
    const now = new Date();
    await this.database.db.transaction(async (transaction) => {
      const updated = await transaction.update(warrantyCases).set({ status: toState, revision: row.revision + 1, updatedAt: now, closedAt: toState === 'CLOSED' ? now : row.closedAt }).where(and(eq(warrantyCases.id, row.id), eq(warrantyCases.status, row.status), eq(warrantyCases.revision, row.revision)));
      if (updated.rowCount !== 1) throw new ConflictException('Warranty case changed concurrently; reload and retry');
      await transaction.insert(warrantyStateEvents).values({ id: randomUUID(), warrantyCaseId: row.id, fromState: row.status, toState, actorAccountId: actor.id, reason, evidenceRef, correlationId });
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'WARRANTY_CASE_STATE_CHANGED', aggregateType: 'warranty_case', aggregateId: row.id, aggregateVersion: row.revision + 1, payload: { recipientAccountId: row.clientAccountId, templateKey: 'warranty_case_state_changed', objectReference: row.id, metadata: { fromState: row.status, toState } } });
    });
  }

  private async getCase(caseId: string) {
    const rows = await this.database.db.select().from(warrantyCases).where(eq(warrantyCases.id, caseId)).limit(1);
    if (!rows[0]) throw new NotFoundException('Warranty case not found');
    return rows[0];
  }

  private async getResolution(resolutionId: string): Promise<ResolutionView> {
    const rows = await this.database.db.select().from(warrantyResolutions).where(eq(warrantyResolutions.id, resolutionId)).limit(1);
    if (!rows[0]) throw new NotFoundException('Resolution not found');
    return this.resolutionView(rows[0]);
  }

  private caseView(row: typeof warrantyCases.$inferSelect): WarrantyCaseView {
    return { ...row, status: this.value(warrantyCaseStates, row.status, 'warranty state'), eligibilityStatus: this.value(warrantyEligibilityStatuses, row.eligibilityStatus, 'eligibility status') };
  }

  private resolutionView(row: typeof warrantyResolutions.$inferSelect): ResolutionView {
    return { ...row, resolutionType: this.value(warrantyResolutionTypes, row.resolutionType, 'resolution type'), status: this.value(warrantyResolutionStatuses, row.status, 'resolution status') };
  }

  private value<const T extends readonly string[]>(values: T, value: string, label: string): T[number] {
    if ((values as readonly string[]).includes(value)) return value as T[number];
    throw new Error(`Invalid ${label} stored in database`);
  }
}
