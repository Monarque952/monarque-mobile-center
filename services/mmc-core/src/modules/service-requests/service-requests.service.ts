import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import { customerDevices, serviceCases, serviceCatalog, serviceRequests, serviceStateEvents, type ServiceRequestState } from '../../platform/database/schema.js';
import { AuditService } from '../security/audit.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import type { Actor } from '../security/security.types.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { ServiceCatalogService } from './service-catalog.service.js';
import type { ConvertServiceRequestDto, CreateServiceRequestDto, QualifyServiceRequestDto, RejectServiceRequestDto, UpdateServiceRequestDto } from './service-request.dto.js';

@Injectable()
export class ServiceRequestsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(ServiceCatalogService) private readonly catalog: ServiceCatalogService,
  ) {}

  async create(actor: Actor, input: CreateServiceRequestDto) {
    this.authorization.requireClient(actor);
    const service = await this.catalog.requireActive(input.serviceId);
    if (service.requiresDevice && !input.deviceId) throw new BadRequestException('A device is required for this service');
    if (input.deviceId) await this.requireOwnedDevice(actor, input.deviceId);
    const id = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(serviceRequests).values({
        id, customerAccountId: actor.id, serviceId: service.id, deviceId: input.deviceId, channel: input.channel,
        title: input.title.trim(), problemDescription: input.problemDescription.trim(), priority: input.priority ?? 'NORMAL',
        source: input.source ?? 'DIRECT', campaignCode: input.campaignCode?.trim(), referralCode: input.referralCode?.trim(), state: 'SUBMITTED',
      });
      await this.outbox.enqueueInTransaction(transaction, {
        eventType: 'SERVICE_REQUEST_SUBMITTED', aggregateType: 'service_request', aggregateId: id, aggregateVersion: 1,
        payload: { recipientAccountId: actor.id, templateKey: 'service_request_submitted', objectReference: id },
      });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_REQUEST_CREATED', subjectType: 'service_request', subjectId: id, outcome: 'SUCCESS' });
    return this.getForActor(actor, id);
  }

  async list(actor: Actor) {
    const rows = this.isStaff(actor)
      ? await this.database.db.select().from(serviceRequests).orderBy(asc(serviceRequests.createdAt))
      : await this.database.db.select().from(serviceRequests).where(eq(serviceRequests.customerAccountId, actor.id)).orderBy(asc(serviceRequests.createdAt));
    return this.views(rows);
  }

  async getForActor(actor: Actor, id: string) {
    const rows = await this.database.db.select().from(serviceRequests).where(eq(serviceRequests.id, id)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Service request not found');
    if (row.customerAccountId !== actor.id && !this.isStaff(actor)) throw new ForbiddenException('Service request access denied');
    return (await this.views([row]))[0];
  }

  async update(actor: Actor, id: string, input: UpdateServiceRequestDto) {
    this.authorization.requireClient(actor);
    const row = await this.requireOwner(actor, id);
    if (!['SUBMITTED', 'NEEDS_INFORMATION'].includes(row.state)) throw new ConflictException('Service request can no longer be edited');
    if (input.deviceId) await this.requireOwnedDevice(actor, input.deviceId);
    const values = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
    if (Object.keys(values).length === 0) throw new BadRequestException('At least one editable field is required');
    const result = await this.database.db.update(serviceRequests).set({ ...values, updatedAt: new Date(), revision: row.revision + 1 }).where(and(eq(serviceRequests.id, id), eq(serviceRequests.revision, row.revision)));
    if (result.rowCount !== 1) throw new ConflictException('Service request changed concurrently; reload and retry');
    return this.getForActor(actor, id);
  }

  async qualify(actor: Actor, id: string, input: QualifyServiceRequestDto) {
    this.authorization.requireServiceRequestStaff(actor);
    const row = await this.requireRequest(id);
    if (!['SUBMITTED', 'QUALIFYING', 'NEEDS_INFORMATION'].includes(row.state)) throw new ConflictException('Service request cannot be qualified from its current state');
    if (input.state === 'OUT_OF_ZONE' || input.state === 'NO_SLOT' || input.state === 'BLOCKED') {
      if (!input.reason?.trim()) throw new BadRequestException('A reason is required for this decision');
    }
    return this.transition(actor, row, input.state, input.reason);
  }

  async reject(actor: Actor, id: string, input: RejectServiceRequestDto) {
    this.authorization.requireServiceRequestStaff(actor);
    if (!input.reason?.trim()) throw new BadRequestException('A reason is required for rejection');
    const row = await this.requireRequest(id);
    if (['CLOSED', 'DECLINED', 'CANCELLED'].includes(row.state)) throw new ConflictException('Service request is already closed');
    return this.transition(actor, row, 'DECLINED', input.reason.trim());
  }

  async convertToCase(actor: Actor, id: string, input: ConvertServiceRequestDto) {
    this.authorization.requireServiceRequestStaff(actor);
    const row = await this.requireRequest(id);
    if (row.serviceCaseId) throw new ConflictException('Service request already has a service case');
    if (['DECLINED', 'CANCELLED', 'CLOSED', 'OUT_OF_ZONE', 'NO_SLOT'].includes(row.state)) throw new ConflictException('Service request cannot be converted from its current state');
    const service = await this.catalog.requireActive(row.serviceId);
    const device = await this.requireOwnedDevice({ id: row.customerAccountId } as Actor, input.deviceId);
    const caseId = randomUUID();
    const caseType = service.defaultCaseType ?? 'REPAIR';
    const ownershipProofStatus = caseType === 'UNLOCK' ? 'PENDING' : 'NOT_REQUIRED';
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(serviceCases).values({ id: caseId, customerAccountId: row.customerAccountId, deviceId: device.id, serviceRequestId: id, serviceChannel: row.channel, serviceLocationId: row.serviceLocationId, caseType, state: 'REQUESTED', title: row.title, problemDescription: row.problemDescription, ownershipProofStatus });
      await transaction.insert(serviceStateEvents).values({ id: randomUUID(), caseId, fromState: null, toState: 'REQUESTED', actorAccountId: actor.id });
      await transaction.update(serviceRequests).set({ deviceId: device.id, serviceCaseId: caseId, state: 'ACCEPTED', revision: row.revision + 1, updatedAt: new Date() }).where(and(eq(serviceRequests.id, id), eq(serviceRequests.revision, row.revision)));
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'SERVICE_REQUEST_CONVERTED', aggregateType: 'service_request', aggregateId: id, aggregateVersion: row.revision + 1, payload: { recipientAccountId: row.customerAccountId, templateKey: 'service_request_converted', objectReference: caseId } });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_REQUEST_CONVERTED', subjectType: 'service_request', subjectId: id, outcome: 'SUCCESS', metadata: { serviceCaseId: caseId } });
    return this.getForActor(actor, id);
  }

  private async transition(actor: Actor, row: typeof serviceRequests.$inferSelect, state: ServiceRequestState, reason?: string) {
    const result = await this.database.db.update(serviceRequests).set({ state, rejectionReason: state === 'DECLINED' ? reason : row.rejectionReason, revision: row.revision + 1, updatedAt: new Date(), closedAt: ['DECLINED', 'CANCELLED', 'CLOSED'].includes(state) ? new Date() : row.closedAt }).where(and(eq(serviceRequests.id, row.id), eq(serviceRequests.revision, row.revision)));
    if (result.rowCount !== 1) throw new ConflictException('Service request changed concurrently; reload and retry');
    await this.audit.record({ actorAccountId: actor.id, action: `SERVICE_REQUEST_${state}`, subjectType: 'service_request', subjectId: row.id, outcome: 'SUCCESS', ...(reason ? { metadata: { reason } } : {}) });
    return this.getForActor(actor, row.id);
  }

  private async requireRequest(id: string) {
    const rows = await this.database.db.select().from(serviceRequests).where(eq(serviceRequests.id, id)).limit(1);
    if (!rows[0]) throw new NotFoundException('Service request not found');
    return rows[0];
  }

  private async requireOwner(actor: Actor, id: string) {
    const row = await this.requireRequest(id);
    if (row.customerAccountId !== actor.id) throw new ForbiddenException('Service request access denied');
    return row;
  }

  private async requireOwnedDevice(actor: Actor, deviceId: string) {
    const rows = await this.database.db.select({ id: customerDevices.id, ownerAccountId: customerDevices.ownerAccountId, archivedAt: customerDevices.archivedAt }).from(customerDevices).where(eq(customerDevices.id, deviceId)).limit(1);
    const device = rows[0];
    if (!device || device.ownerAccountId !== actor.id || device.archivedAt) throw new NotFoundException('Device not found');
    return device;
  }

  private isStaff(actor: Actor) { return actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role)); }

  private async views(rows: Array<typeof serviceRequests.$inferSelect>) {
    if (!rows.length) return [];
    const services = await this.database.db.select().from(serviceCatalog).where(inArray(serviceCatalog.id, rows.map((row) => row.serviceId)));
    const serviceById = new Map(services.map((service) => [service.id, service]));
    return rows.map((row) => ({ ...row, service: serviceById.get(row.serviceId) ? { id: serviceById.get(row.serviceId)!.id, code: serviceById.get(row.serviceId)!.code, name: serviceById.get(row.serviceId)!.name, active: serviceById.get(row.serviceId)!.active } : null, state: row.state as ServiceRequestState, clientStatus: this.clientStatus(row.state as ServiceRequestState) }));
  }

  private clientStatus(state: ServiceRequestState) {
    if (state === 'SUBMITTED') return { code: 'RECEIVED', label: 'Demande reçue', nextAction: 'WAIT_FOR_MMC' } as const;
    if (state === 'QUALIFYING') return { code: 'UNDER_REVIEW', label: 'Demande en qualification', nextAction: 'WAIT_FOR_MMC' } as const;
    if (state === 'NEEDS_INFORMATION') return { code: 'ACTION_REQUIRED', label: 'Informations nécessaires', nextAction: 'PROVIDE_INFORMATION' } as const;
    if (state === 'ACCEPTED') return { code: 'READY_FOR_SCHEDULING', label: 'Demande acceptée', nextAction: 'WAIT_FOR_APPOINTMENT' } as const;
    if (state === 'SCHEDULED') return { code: 'SCHEDULED', label: 'Intervention planifiée', nextAction: 'WAIT_FOR_APPOINTMENT' } as const;
    if (state === 'IN_PROGRESS') return { code: 'IN_PROGRESS', label: 'Intervention en cours', nextAction: 'WAIT_FOR_MMC' } as const;
    if (state === 'COMPLETED') return { code: 'COMPLETED', label: 'Service terminé', nextAction: 'REVIEW_SERVICE' } as const;
    if (state === 'CLOSED') return { code: 'CLOSED', label: 'Dossier clôturé', nextAction: 'CONTACT_SUPPORT_IF_NEEDED' } as const;
    if (state === 'DECLINED') return { code: 'DECLINED', label: 'Demande refusée', nextAction: 'CONTACT_SUPPORT' } as const;
    return { code: 'BLOCKED', label: 'Demande bloquée', nextAction: 'CONTACT_SUPPORT' } as const;
  }
}
