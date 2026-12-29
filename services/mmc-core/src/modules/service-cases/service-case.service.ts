import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import {
  accountRoles,
  customerDevices,
  deviceCategories,
  identityAccounts,
  ownershipProofStatuses,
  serviceCaseStates,
  serviceCaseTypes,
  serviceCases,
  serviceQuotes,
  serviceStateEvents,
  type DeviceCategory,
  type OwnershipProofStatus,
  type ServiceCaseState,
  type ServiceCaseType,
} from '../../platform/database/schema.js';
import { AuditService } from '../security/audit.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import { OutboxService } from '../outbox/outbox.service.js';
import type { Actor } from '../security/security.types.js';
import type { ServiceCaseView } from './service-case.types.js';

const allowedTransitions: Record<ServiceCaseState, ServiceCaseState[]> = {
  REQUESTED: ['AWAITING_RECEPTION'],
  AWAITING_RECEPTION: ['RECEIVED'],
  RECEIVED: ['DIAGNOSIS'],
  DIAGNOSIS: ['QUOTED'],
  QUOTED: ['APPROVED', 'DECLINED'],
  APPROVED: ['IN_PROGRESS'],
  DECLINED: ['CLOSED'],
  IN_PROGRESS: ['QUALITY_CHECK', 'PAUSED', 'BLOCKED'],
  PAUSED: ['IN_PROGRESS'],
  BLOCKED: ['IN_PROGRESS'],
  QUALITY_CHECK: ['READY_FOR_RETURN', 'REWORK'],
  REWORK: ['QUALITY_CHECK'],
  READY_FOR_RETURN: ['RETURNED'],
  RETURNED: ['CLOSED'],
  CLOSED: [],
};

const clientStatuses: Record<ServiceCaseState, { code: string; label: string; nextAction: string }> = {
  REQUESTED: { code: 'RECEIVED', label: 'Dossier reçu', nextAction: 'WAIT_FOR_MMC' },
  AWAITING_RECEPTION: { code: 'ACTION_REQUIRED', label: 'Dépôt à confirmer', nextAction: 'BRING_DEVICE_TO_MMC' },
  RECEIVED: { code: 'RECEIVED', label: 'Appareil réceptionné', nextAction: 'WAIT_FOR_MMC' },
  DIAGNOSIS: { code: 'UNDER_REVIEW', label: 'Diagnostic en cours', nextAction: 'WAIT_FOR_DIAGNOSIS' },
  QUOTED: { code: 'ACTION_REQUIRED', label: 'Votre décision est attendue', nextAction: 'DECIDE_QUOTE' },
  APPROVED: { code: 'SCHEDULED', label: 'Intervention approuvée', nextAction: 'WAIT_FOR_MMC' },
  DECLINED: { code: 'CLOSED', label: 'Devis refusé', nextAction: 'CONTACT_SUPPORT' },
  IN_PROGRESS: { code: 'IN_PROGRESS', label: 'Intervention en cours', nextAction: 'WAIT_FOR_MMC' },
  PAUSED: { code: 'ACTION_REQUIRED', label: 'Dossier en pause', nextAction: 'CONTACT_SUPPORT' },
  BLOCKED: { code: 'ACTION_REQUIRED', label: 'Dossier bloqué', nextAction: 'CONTACT_SUPPORT' },
  QUALITY_CHECK: { code: 'UNDER_REVIEW', label: 'Contrôle qualité en cours', nextAction: 'WAIT_FOR_MMC' },
  REWORK: { code: 'UNDER_REVIEW', label: 'Reprise technique en cours', nextAction: 'WAIT_FOR_MMC' },
  READY_FOR_RETURN: { code: 'ACTION_REQUIRED', label: 'Restitution à organiser', nextAction: 'ARRANGE_RETURN' },
  RETURNED: { code: 'COMPLETED', label: 'Appareil restitué', nextAction: 'REVIEW_SERVICE' },
  CLOSED: { code: 'CLOSED', label: 'Dossier clôturé', nextAction: 'CONTACT_SUPPORT_IF_NEEDED' },
};

@Injectable()
export class ServiceCaseService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  async createDevice(actor: Actor, input: { category: DeviceCategory; brand?: string; model?: string; serialNumber?: string; imei?: string; storage?: string; color?: string; purchaseYear?: number; description?: string }): Promise<{ id: string }> {
    this.authorization.requireClient(actor);
    const id = randomUUID();
    await this.database.db.insert(customerDevices).values({ id, ownerAccountId: actor.id, ...input });
    return { id };
  }

  async listDevices(actor: Actor) {
    this.authorization.requireClient(actor);
    const rows = await this.database.db.select().from(customerDevices).where(and(eq(customerDevices.ownerAccountId, actor.id), isNull(customerDevices.archivedAt)));
    return rows.map((row) => this.deviceView(row));
  }

  async getDevice(actor: Actor, deviceId: string) {
    this.authorization.requireClient(actor);
    const rows = await this.database.db.select().from(customerDevices).where(eq(customerDevices.id, deviceId)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Device not found');
    if (row.ownerAccountId !== actor.id && !actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role))) {
      throw new ForbiddenException('Device access denied');
    }
    return this.deviceView(row);
  }

  async updateDevice(actor: Actor, deviceId: string, input: { category?: DeviceCategory; brand?: string; model?: string; serialNumber?: string; imei?: string; storage?: string; color?: string; purchaseYear?: number; description?: string }) {
    this.authorization.requireClient(actor);
    const row = await this.requireOwnedDevice(actor, deviceId);
      if (!Object.values(input).some((value) => value !== undefined)) throw new BadRequestException('At least one editable field is required');
    const result = await this.database.db.update(customerDevices)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(customerDevices.id, row.id), isNull(customerDevices.archivedAt)))
      .returning();
    return this.deviceView(result[0] ?? row);
  }

  async archiveDevice(actor: Actor, deviceId: string) {
    this.authorization.requireClient(actor);
    const row = await this.requireOwnedDevice(actor, deviceId);
    const result = await this.database.db.update(customerDevices)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(customerDevices.id, row.id), isNull(customerDevices.archivedAt)))
      .returning({ id: customerDevices.id });
    if (result.length === 0) throw new ConflictException('Device is already archived');
    return { id: deviceId, archived: true };
  }

  async createCase(actor: Actor, input: { deviceId: string; caseType: ServiceCaseType; title: string; problemDescription: string }): Promise<ServiceCaseView> {
    this.authorization.requireClient(actor);
    const deviceRows = await this.database.db.select({ id: customerDevices.id, ownerAccountId: customerDevices.ownerAccountId }).from(customerDevices).where(and(eq(customerDevices.id, input.deviceId), isNull(customerDevices.archivedAt))).limit(1);
    const device = deviceRows[0];
    if (!device || device.ownerAccountId !== actor.id) throw new NotFoundException('Device not found');
    const id = randomUUID();
    const ownershipProofStatus: OwnershipProofStatus = input.caseType === 'UNLOCK' ? 'PENDING' : 'NOT_REQUIRED';
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(serviceCases).values({
        id,
        customerAccountId: actor.id,
        deviceId: input.deviceId,
        caseType: input.caseType,
        state: 'REQUESTED',
        title: input.title,
        problemDescription: input.problemDescription,
        ownershipProofStatus,
      });
      await transaction.insert(serviceStateEvents).values({ id: randomUUID(), caseId: id, fromState: null, toState: 'REQUESTED', actorAccountId: actor.id });
      await this.outbox.enqueueInTransaction(transaction, {
        eventType: 'SERVICE_CASE_STATE_CHANGED', aggregateType: 'service_case', aggregateId: id, aggregateVersion: 1,
        payload: { recipientAccountId: actor.id, templateKey: 'service_case_requested', objectReference: id, metadata: { state: 'REQUESTED' } },
      });
    });
    return (await this.getCaseForActor(actor, id));
  }

  async listCases(actor: Actor): Promise<ServiceCaseView[]> {
    const rows = actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role))
      ? await this.database.db.select().from(serviceCases)
      : actor.roles.includes('TECHNICIAN')
        ? await this.database.db.select().from(serviceCases).where(eq(serviceCases.assignedTechnicianId, actor.id))
        : await this.database.db.select().from(serviceCases).where(eq(serviceCases.customerAccountId, actor.id));
    return this.caseViews(rows, actor);
  }

  async getCaseForActor(actor: Actor, caseId: string): Promise<ServiceCaseView> {
    const rows = await this.database.db.select().from(serviceCases).where(eq(serviceCases.id, caseId)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Service case not found');
    this.authorization.requireCaseRead(actor, row.customerAccountId, row.assignedTechnicianId);
    return this.caseView(row, actor);
  }

  async updateCase(actor: Actor, caseId: string, input: { title?: string; problemDescription?: string }): Promise<ServiceCaseView> {
    this.authorization.requireClient(actor);
    const rows = await this.database.db.select().from(serviceCases).where(eq(serviceCases.id, caseId)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Service case not found');
    if (row.customerAccountId !== actor.id) throw new ForbiddenException('Only the customer can update this service case');
    if (['CLOSED', 'RETURNED'].includes(row.state)) throw new ConflictException('Closed service cases cannot be edited');
    if (!input.title && !input.problemDescription) throw new BadRequestException('At least one editable field is required');
    const result = await this.database.db.update(serviceCases)
      .set({ ...input, updatedAt: new Date(), revision: row.revision + 1 })
      .where(and(eq(serviceCases.id, caseId), eq(serviceCases.revision, row.revision)));
    if (result.rowCount !== 1) throw new ConflictException('Service case changed concurrently; reload and retry');
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_CASE_UPDATED', subjectType: 'service_case', subjectId: caseId, outcome: 'SUCCESS' });
    return this.getCaseForActor(actor, caseId);
  }

  async assignTechnician(actor: Actor, caseId: string, technicianAccountId: string): Promise<ServiceCaseView> {
    this.requireAdmin(actor);
    const technician = await this.database.db.select({ id: identityAccounts.id, kind: identityAccounts.kind, status: identityAccounts.status }).from(identityAccounts).where(eq(identityAccounts.id, technicianAccountId)).limit(1);
    if (!technician[0] || technician[0].kind !== 'STAFF' || technician[0].status !== 'ACTIVE') throw new BadRequestException('Technician account is not active');
    const roleRows = await this.database.db.select({ role: accountRoles.role }).from(accountRoles).where(and(eq(accountRoles.accountId, technicianAccountId), eq(accountRoles.role, 'TECHNICIAN'), isNull(accountRoles.revokedAt))).limit(1);
    if (roleRows.length === 0) throw new BadRequestException('Account is not a technician');
    const result = await this.database.db.update(serviceCases).set({ assignedTechnicianId: technicianAccountId, updatedAt: new Date() }).where(eq(serviceCases.id, caseId));
    if (result.rowCount === 0) throw new NotFoundException('Service case not found');
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_CASE_ASSIGNED', subjectType: 'service_case', subjectId: caseId, outcome: 'SUCCESS', metadata: { technicianAccountId } });
    return this.getCaseForActor(actor, caseId);
  }

  async verifyOwnership(actor: Actor, caseId: string, evidenceRef: string): Promise<ServiceCaseView> {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT'].includes(role))) throw new ForbiddenException('Ownership verification denied');
    const rows = await this.database.db.select().from(serviceCases).where(eq(serviceCases.id, caseId)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Service case not found');
    if (row.caseType !== 'UNLOCK') throw new BadRequestException('Ownership proof applies only to unlock cases');
    await this.database.db.update(serviceCases).set({ ownershipProofStatus: 'VERIFIED', updatedAt: new Date() }).where(eq(serviceCases.id, caseId));
    await this.audit.record({ actorAccountId: actor.id, action: 'OWNERSHIP_PROOF_VERIFIED', subjectType: 'service_case', subjectId: caseId, outcome: 'SUCCESS', metadata: { evidenceRef } });
    return this.getCaseForActor(actor, caseId);
  }

  async transition(actor: Actor, caseId: string, input: { toState: ServiceCaseState; reason?: string; evidenceRef?: string; correlationId?: string }): Promise<ServiceCaseView> {
    const rows = await this.database.db.select().from(serviceCases).where(eq(serviceCases.id, caseId)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Service case not found');
    const currentState = this.value(serviceCaseStates, row.state, 'service case state');
    const targetState = input.toState;
    if (!allowedTransitions[currentState].includes(targetState)) throw new BadRequestException(`Transition ${currentState} -> ${targetState} is not allowed`);

    const clientApproval = targetState === 'APPROVED' || targetState === 'DECLINED';
    if (clientApproval) {
      if (actor.id !== row.customerAccountId) throw new ForbiddenException('Only the customer can approve or decline the quote');
      if (targetState === 'APPROVED') {
        const acceptedQuote = await this.database.db.select({ id: serviceQuotes.id }).from(serviceQuotes).where(and(eq(serviceQuotes.serviceCaseId, caseId), eq(serviceQuotes.status, 'ACCEPTED'))).limit(1);
        if (!acceptedQuote[0]) throw new BadRequestException('An accepted quote is required before approval');
      }
    } else {
      if (targetState === 'QUOTED') {
        this.authorization.requireQuoteWrite(actor, row.assignedTechnicianId);
        const issuedQuote = await this.database.db.select({ id: serviceQuotes.id }).from(serviceQuotes).where(and(eq(serviceQuotes.serviceCaseId, caseId), eq(serviceQuotes.status, 'ISSUED'))).limit(1);
        if (!issuedQuote[0]) throw new BadRequestException('An issued quote is required before QUOTED');
      } else {
        this.authorization.requireCaseOperationalAccess(actor, row.assignedTechnicianId);
      }
    }
    if (targetState === 'RECEIVED' && !input.evidenceRef) throw new BadRequestException('Deposit evidence is required');
    if (targetState === 'RETURNED' && !input.evidenceRef) throw new BadRequestException('Return evidence is required');
    if (row.caseType === 'UNLOCK' && ['RECEIVED', 'DIAGNOSIS', 'QUOTED', 'APPROVED', 'IN_PROGRESS'].includes(targetState) && row.ownershipProofStatus !== 'VERIFIED') {
      throw new ForbiddenException('Verified ownership proof is required for unlock cases');
    }
    const now = new Date();
    await this.database.db.transaction(async (transaction) => {
      const result = await transaction.update(serviceCases)
        .set({ state: targetState, revision: row.revision + 1, updatedAt: now, closedAt: targetState === 'CLOSED' ? now : row.closedAt })
        .where(and(eq(serviceCases.id, caseId), eq(serviceCases.state, currentState)));
      if (result.rowCount !== 1) throw new ConflictException('Service case changed concurrently; reload and retry');
      await transaction.insert(serviceStateEvents).values({
        id: randomUUID(), caseId, fromState: currentState, toState: targetState, actorAccountId: actor.id,
        reason: input.reason, evidenceRef: input.evidenceRef, correlationId: input.correlationId,
      });
      await this.outbox.enqueueInTransaction(transaction, {
        eventType: 'SERVICE_CASE_STATE_CHANGED', aggregateType: 'service_case', aggregateId: caseId, aggregateVersion: row.revision + 1,
        payload: { recipientAccountId: row.customerAccountId, templateKey: 'service_case_state_changed', objectReference: caseId, metadata: { fromState: currentState, toState: targetState } },
      });
    });
    return this.getCaseForActor(actor, caseId);
  }

  private requireAdmin(actor: Actor): void {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN'].includes(role))) throw new ForbiddenException('Administrative role required');
  }

  private async requireOwnedDevice(actor: Actor, deviceId: string) {
    const rows = await this.database.db.select().from(customerDevices).where(eq(customerDevices.id, deviceId)).limit(1);
    const row = rows[0];
    if (!row || row.ownerAccountId !== actor.id || row.archivedAt) throw new NotFoundException('Device not found');
    return row;
  }

  private deviceView(row: typeof customerDevices.$inferSelect) {
    return { id: row.id, ownerAccountId: row.ownerAccountId, category: this.value(deviceCategories, row.category, 'device category'), brand: row.brand, model: row.model, serialNumber: row.serialNumber, imei: row.imei, storage: row.storage, color: row.color, purchaseYear: row.purchaseYear, description: row.description, createdAt: row.createdAt, updatedAt: row.updatedAt };
  }

  private async caseView(row: typeof serviceCases.$inferSelect, actor?: Actor): Promise<ServiceCaseView> {
    const views = await this.caseViews([row], actor);
    return views[0]!;
  }

  private async caseViews(rows: Array<typeof serviceCases.$inferSelect>, actor?: Actor): Promise<ServiceCaseView[]> {
    if (rows.length === 0) return [];
    const timelineRows = await this.database.db.select().from(serviceStateEvents)
      .where(inArray(serviceStateEvents.caseId, rows.map((row) => row.id)))
      .orderBy(asc(serviceStateEvents.createdAt));
    const timelineByCase = new Map<string, typeof timelineRows>();
    for (const event of timelineRows) {
      const events = timelineByCase.get(event.caseId) ?? [];
      events.push(event);
      timelineByCase.set(event.caseId, events);
    }

    const deviceRows = await this.database.db.select().from(customerDevices)
      .where(inArray(customerDevices.id, rows.map((row) => row.deviceId)));
    const deviceById = new Map(deviceRows.map((device) => [device.id, device]));

    return rows.map((row) => this.toCaseView(row, timelineByCase.get(row.id) ?? [], actor, deviceById.get(row.deviceId)));
  }

  private toCaseView(row: typeof serviceCases.$inferSelect, timelineRows: Array<typeof serviceStateEvents.$inferSelect>, actor?: Actor, device?: typeof customerDevices.$inferSelect): ServiceCaseView {
    const state = this.value(serviceCaseStates, row.state, 'service case state');
    const allowedNextStates: ServiceCaseState[] = actor?.kind === 'CLIENT'
      ? (state === 'QUOTED' ? ['APPROVED', 'DECLINED'] : [])
      : [...allowedTransitions[state]];
    return {
      ...row,
      deviceBrand: device?.brand ?? null,
      deviceModel: device?.model ?? null,
      deviceStorage: device?.storage ?? null,
      deviceColor: device?.color ?? null,
      deviceImei: device?.imei ?? null,
      devicePurchaseYear: device?.purchaseYear ?? null,
      caseType: this.value(serviceCaseTypes, row.caseType, 'service case type'),
      state,
      ownershipProofStatus: this.value(ownershipProofStatuses, row.ownershipProofStatus, 'ownership proof status'),
      allowedNextStates,
      clientStatus: clientStatuses[state],
      timeline: timelineRows.map((event) => ({
        ...event,
        fromState: event.fromState === null ? null : this.value(serviceCaseStates, event.fromState, 'service case timeline source state'),
        toState: this.value(serviceCaseStates, event.toState, 'service case timeline target state'),
      })),
    };
  }

  private value<const T extends readonly string[]>(values: T, value: string, label: string): T[number] {
    if ((values as readonly string[]).includes(value)) return value as T[number];
    throw new Error(`Invalid ${label} stored in database`);
  }
}
