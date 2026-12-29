import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, gte, gt, inArray, isNull, lt, lte, ne, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService, type MmcTransaction } from '../../platform/database/database.service.js';
import { accountRoles, appointments, fieldAssignments, fieldVisitEvents, identityAccounts, serviceCases, serviceLocations, serviceRequests, serviceZones, technicianAvailability } from '../../platform/database/schema.js';
import { AuditService } from '../security/audit.service.js';
import { AuthorizationService } from '../security/authorization.service.js';
import type { Actor } from '../security/security.types.js';
import { OutboxService } from '../outbox/outbox.service.js';
import type { AppointmentDecisionDto, CreateAppointmentDto, CreateAvailabilityDto, CreateFieldAssignmentDto, CreateServiceLocationDto, CreateServiceZoneDto, FieldVisitEventDto, RescheduleAppointmentDto, UpdateServiceZoneDto } from './field-operations.dto.js';

const ACTIVE_APPOINTMENT_STATES = ['REQUESTED', 'PROPOSED', 'CONFIRMED', 'RESCHEDULED'] as const;
const EARTH_RADIUS_METERS = 6_371_000;

@Injectable()
export class FieldOperationsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  async listPublicZones() {
    const rows = await this.database.db.select({ id: serviceZones.id, code: serviceZones.code, city: serviceZones.city, name: serviceZones.name }).from(serviceZones).where(eq(serviceZones.active, true));
    return rows;
  }

  async listZones(actor: Actor) {
    this.authorization.requireFieldOperations(actor);
    return this.database.db.select().from(serviceZones).orderBy(asc(serviceZones.city), asc(serviceZones.name));
  }

  async createZone(actor: Actor, input: CreateServiceZoneDto) {
    this.authorization.requireFieldOperations(actor);
    const code = input.code.trim().toUpperCase();
    const duplicate = await this.database.db.select({ id: serviceZones.id }).from(serviceZones).where(eq(serviceZones.code, code)).limit(1);
    if (duplicate[0]) throw new ConflictException('Zone code already exists');
    const rows = await this.database.db.insert(serviceZones).values({ id: randomUUID(), code, city: input.city.trim(), name: input.name.trim(), centerLatitude: this.latitude(input.centerLatitude), centerLongitude: this.longitude(input.centerLongitude), radiusMeters: input.radiusMeters, active: true }).returning();
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_ZONE_CREATED', subjectType: 'service_zone', subjectId: rows[0]!.id, outcome: 'SUCCESS' });
    return rows[0];
  }

  async updateZone(actor: Actor, id: string, input: UpdateServiceZoneDto) {
    this.authorization.requireFieldOperations(actor);
    const existing = await this.requireZone(id);
    const rows = await this.database.db.update(serviceZones).set({
      ...(input.city === undefined ? {} : { city: input.city.trim() }),
      ...(input.name === undefined ? {} : { name: input.name.trim() }),
      ...(input.centerLatitude === undefined ? {} : { centerLatitude: this.latitude(input.centerLatitude) }),
      ...(input.centerLongitude === undefined ? {} : { centerLongitude: this.longitude(input.centerLongitude) }),
      ...(input.radiusMeters === undefined ? {} : { radiusMeters: input.radiusMeters }),
      ...(input.active === undefined ? {} : { active: input.active }),
      updatedAt: new Date(),
    }).where(eq(serviceZones.id, existing.id)).returning();
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_ZONE_UPDATED', subjectType: 'service_zone', subjectId: id, outcome: 'SUCCESS' });
    return rows[0]!;
  }

  async archiveZone(actor: Actor, id: string) { return this.updateZone(actor, id, { active: false }); }

  async createLocation(actor: Actor, requestId: string, input: CreateServiceLocationDto) {
    this.authorization.requireClient(actor);
    const request = await this.requireOwnedRequest(actor, requestId);
    if (request.channel !== 'HOME') throw new BadRequestException('An exact location is only required for home service requests');
    if (!input.locationConfirmed) throw new BadRequestException('The client must confirm the location before submission');
    if (!Number.isFinite(input.accuracyMeters) || input.accuracyMeters <= 0 || input.accuracyMeters > 10000) throw new BadRequestException('Invalid accuracyMeters');
    const capturedAt = this.parseDate(input.capturedAt, 'capturedAt');
    if (capturedAt.getTime() > Date.now() + 5 * 60 * 1000) throw new BadRequestException('The captured location cannot be in the future');
    const coverage = await this.coverage(input.city, input.latitude, input.longitude, input.accuracyMeters);
    const locationId = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(serviceLocations).values({
        id: locationId, customerAccountId: actor.id, zoneId: coverage.zoneId, label: input.label.trim(), addressLine: input.addressLine.trim(), city: input.city.trim(), landmark: input.landmark?.trim(),
        latitude: this.latitude(input.latitude), longitude: this.longitude(input.longitude), accuracyMeters: input.accuracyMeters.toFixed(2), source: input.source,
        capturedAt, consentVersion: input.consentVersion.trim(), consentedAt: new Date(), coverageStatus: coverage.status,
      });
      await transaction.update(serviceRequests).set({ serviceLocationId: locationId, revision: request.revision + 1, updatedAt: new Date() }).where(and(eq(serviceRequests.id, request.id), eq(serviceRequests.revision, request.revision)));
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'SERVICE_LOCATION_CREATED', subjectType: 'service_location', subjectId: locationId, outcome: 'SUCCESS', metadata: { source: input.source, accuracyMeters: input.accuracyMeters, coverageStatus: coverage.status } });
    return this.getLocation(actor, requestId);
  }

  async getLocation(actor: Actor, requestId: string) {
    const request = await this.requireRequest(requestId);
    if (request.customerAccountId !== actor.id && !actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES', 'FIELD_COORDINATOR'].includes(role))) throw new ForbiddenException('Service location access denied');
    if (!request.serviceLocationId) throw new NotFoundException('Service location not found');
    const rows = await this.database.db.select().from(serviceLocations).where(and(eq(serviceLocations.id, request.serviceLocationId), isNull(serviceLocations.archivedAt))).limit(1);
    if (!rows[0]) throw new NotFoundException('Service location not found');
    return this.locationView(rows[0]);
  }

  async archiveLocation(actor: Actor, requestId: string) {
    this.authorization.requireClient(actor);
    const request = await this.requireOwnedRequest(actor, requestId);
    if (request.state === 'SCHEDULED' || request.state === 'IN_PROGRESS') throw new ConflictException('A scheduled or active request cannot lose its location');
    if (!request.serviceLocationId) throw new NotFoundException('Service location not found');
    await this.database.db.transaction(async (transaction) => {
      await transaction.update(serviceLocations).set({ archivedAt: new Date(), updatedAt: new Date() }).where(eq(serviceLocations.id, request.serviceLocationId!));
      await transaction.update(serviceRequests).set({ serviceLocationId: null, revision: request.revision + 1, updatedAt: new Date() }).where(and(eq(serviceRequests.id, request.id), eq(serviceRequests.revision, request.revision)));
    });
    return { id: request.serviceLocationId, archived: true };
  }

  async getClientProgress(actor: Actor, requestId: string) {
    this.authorization.requireClient(actor);
    const request = await this.requireOwnedRequest(actor, requestId);
    const appointmentRows = await this.database.db.select().from(appointments).where(eq(appointments.serviceRequestId, requestId)).orderBy(asc(appointments.startsAt));
    const assignmentRows = await this.database.db.select({ id: fieldAssignments.id, state: fieldAssignments.state, assignedAt: fieldAssignments.assignedAt, startedAt: fieldAssignments.startedAt, arrivedAt: fieldAssignments.arrivedAt, completedAt: fieldAssignments.completedAt, completionReport: fieldAssignments.completionReport }).from(fieldAssignments).where(eq(fieldAssignments.serviceRequestId, requestId)).orderBy(asc(fieldAssignments.assignedAt));
    return { serviceRequestId: request.id, requestState: request.state, appointment: appointmentRows.at(-1) ?? null, assignment: assignmentRows.at(-1) ?? null };
  }

  async listAppointmentWindows(actor: Actor, requestId: string, fromInput?: string, toInput?: string) {
    this.authorization.requireClient(actor);
    const request = await this.requireOwnedRequest(actor, requestId);
    if (request.channel === 'HOME') {
      if (!request.serviceLocationId) throw new BadRequestException('A confirmed location is required before listing home appointment windows');
      const locationRows = await this.database.db.select({ coverageStatus: serviceLocations.coverageStatus }).from(serviceLocations).where(and(eq(serviceLocations.id, request.serviceLocationId), isNull(serviceLocations.archivedAt))).limit(1);
      if (!locationRows[0] || locationRows[0].coverageStatus !== 'COVERED') throw new BadRequestException('Appointment windows require a covered service location');
    }
    const from = fromInput ? this.parseDate(fromInput, 'from') : new Date();
    const to = toInput ? this.parseDate(toInput, 'to') : new Date(from.getTime() + 14 * 24 * 60 * 60 * 1000);
    if (to <= from || to.getTime() - from.getTime() > 31 * 24 * 60 * 60 * 1000) throw new BadRequestException('Invalid appointment window range');
    const rows = await this.database.db.select({ startsAt: technicianAvailability.startsAt, endsAt: technicianAvailability.endsAt }).from(technicianAvailability).where(and(eq(technicianAvailability.state, 'AVAILABLE'), gt(technicianAvailability.endsAt, from), lt(technicianAvailability.startsAt, to))).orderBy(asc(technicianAvailability.startsAt));
    const unique = new Map<string, { startsAt: string; endsAt: string }>();
    for (const row of rows) { const startsAt = new Date(Math.max(row.startsAt.getTime(), from.getTime())); const endsAt = new Date(Math.min(row.endsAt.getTime(), to.getTime())); if (endsAt.getTime() - startsAt.getTime() >= 15 * 60 * 1000) unique.set(`${startsAt.toISOString()}|${endsAt.toISOString()}`, { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }); }
    return [...unique.values()];
  }

  async createAppointment(actor: Actor, requestId: string, input: CreateAppointmentDto) {
    this.authorization.requireClient(actor);
    const request = await this.requireOwnedRequest(actor, requestId);
    const window = this.window(input.startsAt, input.endsAt);
    if (request.channel === 'HOME') {
      const location = request.serviceLocationId ? await this.database.db.select({ coverageStatus: serviceLocations.coverageStatus }).from(serviceLocations).where(eq(serviceLocations.id, request.serviceLocationId)).limit(1) : [];
      if (!location[0]) throw new BadRequestException('A confirmed location is required for a home appointment');
      if (location[0].coverageStatus === 'OUT_OF_ZONE') throw new BadRequestException('The service location is outside covered zones');
    }
    await this.ensureNoRequestAppointment(requestId, window.startsAt, window.endsAt);
    const id = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(appointments).values({ id, serviceRequestId: requestId, startsAt: window.startsAt, endsAt: window.endsAt, state: 'REQUESTED', requestedBy: actor.id });
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'APPOINTMENT_REQUESTED', aggregateType: 'appointment', aggregateId: id, aggregateVersion: 1, payload: { recipientAccountId: actor.id, templateKey: 'appointment_requested', objectReference: id } });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'APPOINTMENT_REQUESTED', subjectType: 'appointment', subjectId: id, outcome: 'SUCCESS' });
    return this.getAppointment(actor, id);
  }

  async listAppointments(actor: Actor) {
    if (this.isAppointmentStaff(actor)) return this.database.db.select().from(appointments).orderBy(asc(appointments.startsAt));
    const rows = await this.database.db.select({ appointment: appointments }).from(appointments).innerJoin(serviceRequests, eq(appointments.serviceRequestId, serviceRequests.id)).where(eq(serviceRequests.customerAccountId, actor.id)).orderBy(asc(appointments.startsAt));
    return rows.map((row) => row.appointment);
  }

  async getAppointment(actor: Actor, id: string) {
    const rows = await this.database.db.select({ appointment: appointments, customerAccountId: serviceRequests.customerAccountId }).from(appointments).innerJoin(serviceRequests, eq(appointments.serviceRequestId, serviceRequests.id)).where(eq(appointments.id, id)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Appointment not found');
    if (row.customerAccountId !== actor.id && !this.isAppointmentStaff(actor)) throw new ForbiddenException('Appointment access denied');
    return row.appointment;
  }

  async confirmAppointment(actor: Actor, id: string, input: AppointmentDecisionDto) {
    this.authorization.requireFieldOperations(actor);
    const appointment = await this.requireAppointment(id);
    if (!['REQUESTED', 'PROPOSED', 'RESCHEDULED'].includes(appointment.state)) throw new ConflictException('Appointment cannot be confirmed from its current state');
    await this.requireAppointmentLocation(appointment.serviceRequestId);
    const request = await this.requireRequest(appointment.serviceRequestId);
    const now = new Date();
    await this.database.db.transaction(async (transaction) => {
      const updated = await transaction.update(appointments).set({ state: 'CONFIRMED', confirmedBy: actor.id, reason: input.reason?.trim(), revision: appointment.revision + 1, updatedAt: now }).where(and(eq(appointments.id, id), eq(appointments.revision, appointment.revision))).returning();
      if (!updated[0]) throw new ConflictException('Appointment changed concurrently; reload and retry');
      const requestUpdate = await transaction.update(serviceRequests).set({ state: 'SCHEDULED', appointmentId: id, revision: request.revision + 1, updatedAt: now }).where(and(eq(serviceRequests.id, request.id), eq(serviceRequests.revision, request.revision)));
      if (requestUpdate.rowCount !== 1) throw new ConflictException('Service request changed concurrently; reload and retry');
      if (request.serviceCaseId) await transaction.update(serviceCases).set({ appointmentId: id, updatedAt: now }).where(eq(serviceCases.id, request.serviceCaseId));
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'APPOINTMENT_CONFIRMED', aggregateType: 'appointment', aggregateId: id, aggregateVersion: appointment.revision + 1, payload: { recipientAccountId: request.customerAccountId, templateKey: 'appointment_confirmed', objectReference: id } });
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'SERVICE_REQUEST_STATE_CHANGED', aggregateType: 'service_request', aggregateId: request.id, aggregateVersion: request.revision + 1, payload: { recipientAccountId: request.customerAccountId, templateKey: 'service_request_state_changed', objectReference: request.id, metadata: { fromState: request.state, toState: 'SCHEDULED' } } });
      return updated;
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'APPOINTMENT_CONFIRMED', subjectType: 'appointment', subjectId: id, outcome: 'SUCCESS' });
    return this.getAppointment(actor, id);
  }

  async rescheduleAppointment(actor: Actor, id: string, input: RescheduleAppointmentDto) {
    this.authorization.requireFieldOperations(actor);
    const appointment = await this.requireAppointment(id);
    if (!['REQUESTED', 'PROPOSED', 'CONFIRMED', 'RESCHEDULED'].includes(appointment.state)) throw new ConflictException('Appointment cannot be rescheduled');
    const request = await this.requireRequest(appointment.serviceRequestId);
    const window = this.window(input.startsAt, input.endsAt);
    await this.ensureNoRequestAppointment(appointment.serviceRequestId, window.startsAt, window.endsAt, id);
    await this.database.db.transaction(async (transaction) => {
      const updated = await transaction.update(appointments).set({ startsAt: window.startsAt, endsAt: window.endsAt, state: 'RESCHEDULED', reason: input.reason.trim(), revision: appointment.revision + 1, updatedAt: new Date() }).where(and(eq(appointments.id, id), eq(appointments.revision, appointment.revision))).returning();
      if (!updated[0]) throw new ConflictException('Appointment changed concurrently; reload and retry');
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'APPOINTMENT_RESCHEDULED', aggregateType: 'appointment', aggregateId: id, aggregateVersion: appointment.revision + 1, payload: { recipientAccountId: request.customerAccountId, templateKey: 'appointment_rescheduled', objectReference: id, metadata: { reason: input.reason.trim() } } });
      return updated;
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'APPOINTMENT_RESCHEDULED', subjectType: 'appointment', subjectId: id, outcome: 'SUCCESS', metadata: { reason: input.reason.trim() } });
    return this.getAppointment(actor, id);
  }

  async cancelAppointment(actor: Actor, id: string, input: AppointmentDecisionDto) {
    this.authorization.requireFieldOperations(actor);
    const appointment = await this.requireAppointment(id);
    if (!ACTIVE_APPOINTMENT_STATES.includes(appointment.state as typeof ACTIVE_APPOINTMENT_STATES[number])) throw new ConflictException('Appointment is not active');
    const request = await this.requireRequest(appointment.serviceRequestId);
    await this.database.db.transaction(async (transaction) => {
      const updated = await transaction.update(appointments).set({ state: 'CANCELLED', reason: input.reason?.trim(), cancelledAt: new Date(), revision: appointment.revision + 1, updatedAt: new Date() }).where(and(eq(appointments.id, id), eq(appointments.revision, appointment.revision))).returning();
      if (!updated[0]) throw new ConflictException('Appointment changed concurrently; reload and retry');
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'APPOINTMENT_CANCELLED', aggregateType: 'appointment', aggregateId: id, aggregateVersion: appointment.revision + 1, payload: { recipientAccountId: request.customerAccountId, templateKey: 'appointment_cancelled', objectReference: id, metadata: { reason: input.reason?.trim() } } });
      return updated;
    });
    return this.getAppointment(actor, id);
  }

  async createAvailability(actor: Actor, input: CreateAvailabilityDto) {
    this.authorization.requireFieldOperations(actor);
    const window = this.window(input.startsAt, input.endsAt);
    await this.requireTechnician(input.technicianAccountId);
    const rows = await this.database.db.insert(technicianAvailability).values({ id: randomUUID(), technicianAccountId: input.technicianAccountId, startsAt: window.startsAt, endsAt: window.endsAt, state: input.state ?? 'AVAILABLE', createdBy: actor.id }).returning();
    return rows[0];
  }

  async listAvailability(actor: Actor) {
    this.authorization.requireFieldOperations(actor);
    return this.database.db.select().from(technicianAvailability).orderBy(asc(technicianAvailability.startsAt));
  }

  async createAssignment(actor: Actor, input: CreateFieldAssignmentDto) {
    this.authorization.requireFieldOperations(actor);
    const request = await this.requireRequest(input.serviceRequestId);
    const appointment = await this.requireAppointment(input.appointmentId);
    if (appointment.serviceRequestId !== request.id || appointment.state !== 'CONFIRMED') throw new BadRequestException('A confirmed appointment for the same request is required');
    await this.requireTechnician(input.technicianAccountId);
    const availability = await this.database.db.select().from(technicianAvailability).where(and(eq(technicianAvailability.technicianAccountId, input.technicianAccountId), eq(technicianAvailability.state, 'AVAILABLE'), lte(technicianAvailability.startsAt, appointment.startsAt), gte(technicianAvailability.endsAt, appointment.endsAt))).limit(1);
    if (!availability[0]) throw new ConflictException('Technician is not available for the appointment window');
    const existing = await this.database.db.select({ id: fieldAssignments.id }).from(fieldAssignments).where(and(eq(fieldAssignments.serviceRequestId, request.id), ne(fieldAssignments.state, 'CANCELLED'))).limit(1);
    if (existing[0]) throw new ConflictException('Service request already has an active field assignment');
    const overlapping = await this.overlappingTechnicianAssignments(input.technicianAccountId, appointment.startsAt, appointment.endsAt);
    if (overlapping) throw new ConflictException('Technician already has an overlapping field assignment');
    const id = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${input.technicianAccountId}, 0))`);
      const lateOverlap = await this.overlappingTechnicianAssignments(input.technicianAccountId, appointment.startsAt, appointment.endsAt, transaction);
      if (lateOverlap) throw new ConflictException('Technician already has an overlapping field assignment');
      await transaction.insert(fieldAssignments).values({ id, serviceRequestId: request.id, appointmentId: appointment.id, technicianAccountId: input.technicianAccountId, state: 'ASSIGNED', assignedBy: actor.id });
      const requestUpdate = await transaction.update(serviceRequests).set({ fieldAssignmentId: id, revision: sql`${serviceRequests.revision} + 1`, updatedAt: new Date() }).where(and(eq(serviceRequests.id, request.id), eq(serviceRequests.revision, request.revision)));
      if (requestUpdate.rowCount !== 1) throw new ConflictException('Service request changed concurrently; reload and retry');
      if (request.serviceCaseId) await transaction.update(serviceCases).set({ fieldAssignmentId: id, updatedAt: new Date() }).where(eq(serviceCases.id, request.serviceCaseId));
      await this.outbox.enqueueInTransaction(transaction, { eventType: 'FIELD_ASSIGNMENT_CREATED', aggregateType: 'field_assignment', aggregateId: id, aggregateVersion: 1, payload: { recipientAccountId: request.customerAccountId, templateKey: 'field_assignment_created', objectReference: id } });
    });
    await this.audit.record({ actorAccountId: actor.id, action: 'FIELD_ASSIGNMENT_CREATED', subjectType: 'field_assignment', subjectId: id, outcome: 'SUCCESS', metadata: { technicianAccountId: input.technicianAccountId } });
    return this.getAssignment(actor, id);
  }

  async listAssignments(actor: Actor) {
    if (!this.isFieldStaff(actor) && !actor.roles.includes('TECHNICIAN')) throw new ForbiddenException('Field assignment access denied');
    const rows = this.isFieldStaff(actor) ? await this.database.db.select().from(fieldAssignments).orderBy(asc(fieldAssignments.assignedAt)) : await this.database.db.select().from(fieldAssignments).where(eq(fieldAssignments.technicianAccountId, actor.id)).orderBy(asc(fieldAssignments.assignedAt));
    return Promise.all(rows.map((row) => this.assignmentView(row)));
  }

  async getAssignment(actor: Actor, id: string) {
    const rows = await this.database.db.select().from(fieldAssignments).where(eq(fieldAssignments.id, id)).limit(1);
    const row = rows[0];
    if (!row) throw new NotFoundException('Field assignment not found');
    this.authorization.requireFieldRead(actor, row.technicianAccountId);
    return this.assignmentView(row);
  }

  async recordVisitEvent(actor: Actor, id: string, input: FieldVisitEventDto) {
    const rows = await this.database.db.select().from(fieldAssignments).where(eq(fieldAssignments.id, id)).limit(1);
    const assignment = rows[0];
    if (!assignment) throw new NotFoundException('Field assignment not found');
    this.authorization.requireFieldRead(actor, assignment.technicianAccountId);
    const expected: Record<string, string[]> = { ASSIGNED: ['EN_ROUTE', 'CANCELLED'], EN_ROUTE: ['ARRIVED', 'CANCELLED'], ARRIVED: ['STARTED', 'CANCELLED'], IN_PROGRESS: ['COMPLETED', 'CANCELLED'] };
    if (!expected[assignment.state]?.includes(input.eventType)) throw new ConflictException(`Visit event ${input.eventType} is not allowed from ${assignment.state}`);
    if (input.eventType === 'COMPLETED' && !input.report?.trim()) throw new BadRequestException('A completion report is required');
    const occurredAt = input.occurredAt ? this.parseDate(input.occurredAt, 'occurredAt') : new Date();
    const nextState = input.eventType === 'EN_ROUTE' ? 'EN_ROUTE' : input.eventType === 'ARRIVED' ? 'ARRIVED' : input.eventType === 'STARTED' ? 'IN_PROGRESS' : input.eventType === 'COMPLETED' ? 'COMPLETED' : 'CANCELLED';
    const request = await this.requireRequest(assignment.serviceRequestId);
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(fieldVisitEvents).values({ id: randomUUID(), assignmentId: id, eventType: input.eventType, actorAccountId: actor.id, occurredAt, report: input.report?.trim(), evidenceRef: input.evidenceRef?.trim() });
      const assignmentUpdate = await transaction.update(fieldAssignments).set({ state: nextState, revision: assignment.revision + 1, updatedAt: new Date(), ...(input.eventType === 'EN_ROUTE' ? { startedAt: occurredAt } : {}), ...(input.eventType === 'ARRIVED' ? { arrivedAt: occurredAt } : {}), ...(input.eventType === 'COMPLETED' ? { completedAt: occurredAt, completionReport: input.report!.trim() } : {}) }).where(and(eq(fieldAssignments.id, id), eq(fieldAssignments.revision, assignment.revision)));
      if (assignmentUpdate.rowCount !== 1) throw new ConflictException('Field assignment changed concurrently; reload and retry');
      await this.outbox.enqueueInTransaction(transaction, { eventType: `FIELD_VISIT_${input.eventType}`, aggregateType: 'field_assignment', aggregateId: id, aggregateVersion: assignment.revision + 1, payload: { recipientAccountId: request.customerAccountId, templateKey: `field_visit_${input.eventType.toLowerCase()}`, objectReference: id, metadata: { eventType: input.eventType } } });
      if (input.eventType === 'COMPLETED') {
        await transaction.update(appointments).set({ state: 'COMPLETED', updatedAt: new Date() }).where(eq(appointments.id, assignment.appointmentId));
        const requestUpdate = await transaction.update(serviceRequests).set({ state: 'COMPLETED', revision: request.revision + 1, updatedAt: new Date() }).where(and(eq(serviceRequests.id, request.id), eq(serviceRequests.revision, request.revision)));
        if (requestUpdate.rowCount !== 1) throw new ConflictException('Service request changed concurrently; reload and retry');
        await this.outbox.enqueueInTransaction(transaction, { eventType: 'SERVICE_REQUEST_STATE_CHANGED', aggregateType: 'service_request', aggregateId: request.id, aggregateVersion: request.revision + 1, payload: { recipientAccountId: request.customerAccountId, templateKey: 'service_request_state_changed', objectReference: request.id, metadata: { fromState: request.state, toState: 'COMPLETED' } } });
      } else if (input.eventType === 'STARTED' && request.state === 'SCHEDULED') {
        const requestUpdate = await transaction.update(serviceRequests).set({ state: 'IN_PROGRESS', revision: request.revision + 1, updatedAt: new Date() }).where(and(eq(serviceRequests.id, request.id), eq(serviceRequests.revision, request.revision)));
        if (requestUpdate.rowCount !== 1) throw new ConflictException('Service request changed concurrently; reload and retry');
        await this.outbox.enqueueInTransaction(transaction, { eventType: 'SERVICE_REQUEST_STATE_CHANGED', aggregateType: 'service_request', aggregateId: request.id, aggregateVersion: request.revision + 1, payload: { recipientAccountId: request.customerAccountId, templateKey: 'service_request_state_changed', objectReference: request.id, metadata: { fromState: request.state, toState: 'IN_PROGRESS' } } });
      }
    });
    await this.audit.record({ actorAccountId: actor.id, action: `FIELD_VISIT_${input.eventType}`, subjectType: 'field_assignment', subjectId: id, outcome: 'SUCCESS' });
    return this.getAssignment(actor, id);
  }

  private async coverage(city: string, latitude: number, longitude: number, accuracyMeters: number) {
    const zones = await this.database.db.select().from(serviceZones).where(and(eq(serviceZones.active, true), eq(serviceZones.city, city.trim())));
    let nearest: { zoneId: string; distance: number; radius: number } | null = null;
    for (const zone of zones) {
      const distance = this.distance(latitude, longitude, Number(zone.centerLatitude), Number(zone.centerLongitude));
      if (!nearest || distance < nearest.distance) nearest = { zoneId: zone.id, distance, radius: zone.radiusMeters };
    }
    if (!nearest || nearest.distance - accuracyMeters > nearest.radius) return { zoneId: null, status: 'OUT_OF_ZONE' as const };
    if (nearest.distance + accuracyMeters > nearest.radius || accuracyMeters > 100) return { zoneId: nearest.zoneId, status: 'NEEDS_CONFIRMATION' as const };
    return { zoneId: nearest.zoneId, status: 'COVERED' as const };
  }

  private async overlappingTechnicianAssignments(technicianAccountId: string, startsAt: Date, endsAt: Date, transaction?: MmcTransaction) {
    const db = transaction ?? this.database.db;
    const rows = await db.select({ id: fieldAssignments.id }).from(fieldAssignments).innerJoin(appointments, eq(fieldAssignments.appointmentId, appointments.id)).where(and(eq(fieldAssignments.technicianAccountId, technicianAccountId), ne(fieldAssignments.state, 'CANCELLED'), lt(appointments.startsAt, endsAt), gt(appointments.endsAt, startsAt))).limit(1);
    return rows[0] ?? null;
  }

  private async ensureNoRequestAppointment(requestId: string, startsAt: Date, endsAt: Date, excludeId?: string) {
    const rows = await this.database.db.select({ id: appointments.id }).from(appointments).where(and(eq(appointments.serviceRequestId, requestId), inArray(appointments.state, [...ACTIVE_APPOINTMENT_STATES]), lt(appointments.startsAt, endsAt), gt(appointments.endsAt, startsAt), ...(excludeId ? [ne(appointments.id, excludeId)] : []))).limit(1);
    if (rows[0]) throw new ConflictException('The request already has an overlapping appointment');
  }

  private async requireAppointmentLocation(requestId: string) {
    const request = await this.requireRequest(requestId);
    if (request.channel !== 'HOME') return;
    if (!request.serviceLocationId) throw new BadRequestException('A location is required before confirming a home appointment');
    const rows = await this.database.db.select({ coverageStatus: serviceLocations.coverageStatus }).from(serviceLocations).where(and(eq(serviceLocations.id, request.serviceLocationId), isNull(serviceLocations.archivedAt))).limit(1);
    if (!rows[0] || rows[0].coverageStatus !== 'COVERED') throw new BadRequestException('The location must be inside a covered zone with sufficient accuracy');
  }

  private async requireAppointment(id: string) { const rows = await this.database.db.select().from(appointments).where(eq(appointments.id, id)).limit(1); if (!rows[0]) throw new NotFoundException('Appointment not found'); return rows[0]; }
  private async requireRequest(id: string) { const rows = await this.database.db.select().from(serviceRequests).where(eq(serviceRequests.id, id)).limit(1); if (!rows[0]) throw new NotFoundException('Service request not found'); return rows[0]; }
  private async requireOwnedRequest(actor: Actor, id: string) { const row = await this.requireRequest(id); if (row.customerAccountId !== actor.id) throw new ForbiddenException('Service request access denied'); return row; }
  private async requireZone(id: string) { const rows = await this.database.db.select().from(serviceZones).where(eq(serviceZones.id, id)).limit(1); if (!rows[0]) throw new NotFoundException('Service zone not found'); return rows[0]; }
  private async requireTechnician(id: string) { const rows = await this.database.db.select({ id: identityAccounts.id }).from(identityAccounts).innerJoin(accountRoles, and(eq(accountRoles.accountId, identityAccounts.id), eq(accountRoles.role, 'TECHNICIAN'), isNull(accountRoles.revokedAt))).where(and(eq(identityAccounts.id, id), eq(identityAccounts.kind, 'STAFF'), eq(identityAccounts.status, 'ACTIVE'))).limit(1); if (!rows[0]) throw new BadRequestException('Active technician account is required'); return rows[0]; }
  private isFieldStaff(actor: Actor) { return actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'FIELD_COORDINATOR'].includes(role)); }
  private isAppointmentStaff(actor: Actor) { return actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES', 'FIELD_COORDINATOR'].includes(role)); }
  private coordinate(value: number) { if (!Number.isFinite(value)) throw new BadRequestException('Invalid coordinate'); return value.toFixed(7); }
  private latitude(value: number) { if (!Number.isFinite(value) || value < -90 || value > 90) throw new BadRequestException('Invalid latitude'); return this.coordinate(value); }
  private longitude(value: number) { if (!Number.isFinite(value) || value < -180 || value > 180) throw new BadRequestException('Invalid longitude'); return this.coordinate(value); }
  private parseDate(value: string, field: string) { const date = new Date(value); if (Number.isNaN(date.getTime())) throw new BadRequestException(`Invalid ${field}`); return date; }
  private window(startsAtInput: string, endsAtInput: string) { const startsAt = this.parseDate(startsAtInput, 'startsAt'); const endsAt = this.parseDate(endsAtInput, 'endsAt'); if (startsAt <= new Date()) throw new BadRequestException('Appointment must be in the future'); if (endsAt <= startsAt) throw new BadRequestException('Appointment end must be after start'); if (endsAt.getTime() - startsAt.getTime() < 15 * 60 * 1000 || endsAt.getTime() - startsAt.getTime() > 8 * 60 * 60 * 1000) throw new BadRequestException('Appointment duration must be between 15 minutes and 8 hours'); return { startsAt, endsAt }; }
  private distance(lat1: number, lon1: number, lat2: number, lon2: number) { const toRadians = (degrees: number) => degrees * Math.PI / 180; const dLat = toRadians(lat2 - lat1); const dLon = toRadians(lon2 - lon1); const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2; return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); }
  private locationView(row: typeof serviceLocations.$inferSelect) { return { ...row, latitude: Number(row.latitude), longitude: Number(row.longitude), accuracyMeters: Number(row.accuracyMeters) }; }
  private async assignmentView(row: typeof fieldAssignments.$inferSelect) { const locationRows = await this.database.db.select({ location: serviceLocations }).from(serviceRequests).innerJoin(serviceLocations, eq(serviceRequests.serviceLocationId, serviceLocations.id)).where(and(eq(serviceRequests.id, row.serviceRequestId), isNull(serviceLocations.archivedAt))).limit(1); return { ...row, location: locationRows[0] ? this.locationView(locationRows[0].location) : null }; }
}
