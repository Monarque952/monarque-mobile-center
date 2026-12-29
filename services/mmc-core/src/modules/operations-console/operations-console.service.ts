import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, ne } from 'drizzle-orm';
import { DatabaseService } from '../../platform/database/database.service.js';
import { accountRoles, appointments, fieldAssignments, identityAccounts, serviceCatalog, serviceLocations, serviceRequests } from '../../platform/database/schema.js';
import { AuthorizationService } from '../security/authorization.service.js';
import type { Actor } from '../security/security.types.js';
import type { OperationsOverviewQueryDto } from './operations-console.dto.js';

const OPEN_REQUEST_STATES = ['SUBMITTED', 'QUALIFYING', 'NEEDS_INFORMATION', 'ACCEPTED', 'SCHEDULED', 'IN_PROGRESS'];
const BLOCKED_REQUEST_STATES = ['NEEDS_INFORMATION', 'BLOCKED', 'OUT_OF_ZONE', 'NO_SLOT'];
const ACTIVE_ASSIGNMENT_STATES = ['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS'];
const MAX_WINDOW_MS = 31 * 24 * 60 * 60 * 1000;

@Injectable()
export class OperationsConsoleService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
  ) {}

  async overview(actor: Actor, query: OperationsOverviewQueryDto) {
    this.authorization.requireOperationsConsoleRead(actor);
    const { from, to } = this.window(query);
    const db = this.database.db;

    const [openCount, blockedCount, unassignedCount, scheduledCount, activeVisitCount, queueRows, blockedRows, calendarRows, assignmentRows, technicianRows] = await Promise.all([
      db.select({ value: count() }).from(serviceRequests).where(inArray(serviceRequests.state, OPEN_REQUEST_STATES)),
      db.select({ value: count() }).from(serviceRequests).where(inArray(serviceRequests.state, BLOCKED_REQUEST_STATES)),
      db.select({ value: count() }).from(serviceRequests).where(and(inArray(serviceRequests.state, OPEN_REQUEST_STATES), isNull(serviceRequests.fieldAssignmentId))),
      db.select({ value: count() }).from(appointments).where(and(gte(appointments.startsAt, from), lt(appointments.startsAt, to), ne(appointments.state, 'CANCELLED'))),
      db.select({ value: count() }).from(fieldAssignments).where(inArray(fieldAssignments.state, ACTIVE_ASSIGNMENT_STATES)),
      this.requestRows(OPEN_REQUEST_STATES, 100),
      this.requestRows(BLOCKED_REQUEST_STATES, 100),
      db.select({ appointment: appointments, request: serviceRequests, customerName: identityAccounts.displayName })
        .from(appointments)
        .innerJoin(serviceRequests, eq(appointments.serviceRequestId, serviceRequests.id))
        .innerJoin(identityAccounts, eq(serviceRequests.customerAccountId, identityAccounts.id))
        .where(and(gte(appointments.startsAt, from), lt(appointments.startsAt, to)))
        .orderBy(asc(appointments.startsAt)).limit(200),
      db.select({ assignment: fieldAssignments, appointment: appointments, request: serviceRequests, customerName: identityAccounts.displayName, location: serviceLocations })
        .from(fieldAssignments)
        .innerJoin(appointments, eq(fieldAssignments.appointmentId, appointments.id))
        .innerJoin(serviceRequests, eq(fieldAssignments.serviceRequestId, serviceRequests.id))
        .innerJoin(identityAccounts, eq(serviceRequests.customerAccountId, identityAccounts.id))
        .leftJoin(serviceLocations, and(eq(serviceRequests.serviceLocationId, serviceLocations.id), isNull(serviceLocations.archivedAt)))
        .where(and(gte(appointments.startsAt, from), lt(appointments.startsAt, to), inArray(fieldAssignments.state, ACTIVE_ASSIGNMENT_STATES)))
        .orderBy(asc(appointments.startsAt)).limit(200),
      db.select({ id: identityAccounts.id, fullName: identityAccounts.displayName })
        .from(identityAccounts)
        .innerJoin(accountRoles, eq(accountRoles.accountId, identityAccounts.id))
        .where(and(eq(identityAccounts.kind, 'STAFF'), eq(identityAccounts.status, 'ACTIVE'), eq(accountRoles.role, 'TECHNICIAN'), isNull(accountRoles.revokedAt)))
        .orderBy(asc(identityAccounts.displayName)).limit(200),
    ]);

    const technicianIds = assignmentRows.map((row) => row.assignment.technicianAccountId);
    const technicianNames = technicianIds.length === 0 ? [] : await db.select({ id: identityAccounts.id, fullName: identityAccounts.displayName }).from(identityAccounts).where(inArray(identityAccounts.id, technicianIds));
    const nameById = new Map(technicianNames.map((row) => [row.id, row.fullName]));
    const activeByTechnician = new Map<string, number>();
    for (const row of assignmentRows) activeByTechnician.set(row.assignment.technicianAccountId, (activeByTechnician.get(row.assignment.technicianAccountId) ?? 0) + 1);

    return {
      generatedAt: new Date().toISOString(),
      window: { from: from.toISOString(), to: to.toISOString() },
      metrics: {
        openRequests: this.number(openCount[0]?.value),
        blockedRequests: this.number(blockedCount[0]?.value),
        unassignedRequests: this.number(unassignedCount[0]?.value),
        scheduledAppointments: this.number(scheduledCount[0]?.value),
        activeVisits: this.number(activeVisitCount[0]?.value),
      },
      queue: queueRows.map((row) => this.requestView(row)),
      blockedRequests: blockedRows.map((row) => this.requestView(row)),
      calendar: calendarRows.map((row) => ({
        id: row.appointment.id, serviceRequestId: row.appointment.serviceRequestId, startsAt: row.appointment.startsAt.toISOString(), endsAt: row.appointment.endsAt.toISOString(), state: row.appointment.state, title: row.request.title, customer: { id: row.request.customerAccountId, name: row.customerName },
      })),
      activeAssignments: assignmentRows.map((row) => ({
        id: row.assignment.id, serviceRequestId: row.assignment.serviceRequestId, appointmentId: row.assignment.appointmentId, technician: { id: row.assignment.technicianAccountId, name: nameById.get(row.assignment.technicianAccountId) ?? 'Technicien' }, state: row.assignment.state, title: row.request.title, customer: { id: row.request.customerAccountId, name: row.customerName }, location: row.location ? { label: row.location.label, city: row.location.city } : null,
      })),
      technicians: technicianRows.map((row) => ({ id: row.id, fullName: row.fullName, activeAssignments: activeByTechnician.get(row.id) ?? 0 })),
    };
  }

  private async requestRows(states: string[], limit: number) {
    return this.database.db.select({ request: serviceRequests, service: serviceCatalog, customerName: identityAccounts.displayName })
      .from(serviceRequests)
      .innerJoin(serviceCatalog, eq(serviceRequests.serviceId, serviceCatalog.id))
      .innerJoin(identityAccounts, eq(serviceRequests.customerAccountId, identityAccounts.id))
      .where(inArray(serviceRequests.state, states)).orderBy(desc(serviceRequests.updatedAt)).limit(limit);
  }

  private requestView(row: Awaited<ReturnType<OperationsConsoleService['requestRows']>>[number]) {
    const attention = BLOCKED_REQUEST_STATES.includes(row.request.state) ? ['BLOCKED_REQUEST'] : row.request.fieldAssignmentId ? [] : ['UNASSIGNED'];
    return {
      id: row.request.id, customer: { id: row.request.customerAccountId, name: row.customerName }, service: { id: row.service.id, code: row.service.code, name: row.service.name }, state: row.request.state, channel: row.request.channel, priority: row.request.priority, title: row.request.title, deviceId: row.request.deviceId, serviceCaseId: row.request.serviceCaseId, serviceLocationId: row.request.serviceLocationId, appointmentId: row.request.appointmentId, fieldAssignmentId: row.request.fieldAssignmentId, attention, createdAt: row.request.createdAt.toISOString(), updatedAt: row.request.updatedAt.toISOString(),
    };
  }

  private window(query: OperationsOverviewQueryDto): { from: Date; to: Date } {
    const now = Date.now();
    const from = query.from ? new Date(query.from) : new Date(now - 7 * 24 * 60 * 60 * 1000);
    const to = query.to ? new Date(query.to) : new Date(now + 14 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from || to.getTime() - from.getTime() > MAX_WINDOW_MS) throw new BadRequestException('Operations overview window must be valid and no longer than 31 days');
    return { from, to };
  }

  private number(value: unknown): number { return Number(value ?? 0); }
}
