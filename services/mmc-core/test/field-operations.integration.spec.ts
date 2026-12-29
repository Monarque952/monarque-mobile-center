import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import { OutboxWorker } from '../src/modules/outbox/outbox.worker.js';
import type { Actor } from '../src/modules/security/security.types.js';

describe('field operations, location and scheduling integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let client: Actor;
  let coordinator: Actor;
  let technician: Actor;
  let currentActor: Actor;
  let repairServiceId: string;
  let requestId: string;
  let appointmentId: string;
  let assignmentId: string;
  let deviceId: string;

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: (context: { switchToHttp: () => { getRequest: () => { actor?: Actor } } }) => { context.switchToHttp().getRequest().actor = currentActor; return true; } })
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
    identity = app.get(IdentityService);
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const create = async (name: string, roles: Actor['roles']) => {
      await identity.createIdentityLink({ kind: roles.includes('CLIENT') ? 'CLIENT' : 'STAFF', issuer: `https://field-operations.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles });
      const actor = await identity.resolveActor(`https://field-operations.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor);
      return actor;
    };
    client = await create('Field Client', ['CLIENT']);
    coordinator = await create('Field Coordinator', ['FIELD_COORDINATOR']);
    technician = await create('Field Technician', ['TECHNICIAN']);
  });

  after(async () => app.close());

  it('stores a one-shot GPS position with accuracy and computes coverage conservatively', async () => {
    currentActor = coordinator;
    const zone = await app.inject({ method: 'POST', url: '/v1/staff/service-zones', body: { code: `TEST_ZONE_${Date.now()}`, city: 'Lubumbashi', name: 'Synthetic covered zone', centerLatitude: 0, centerLongitude: 0, radiusMeters: 1000 } });
    assert.equal(zone.statusCode, 201);

    const services = await app.inject({ method: 'GET', url: '/v1/public/services' });
    repairServiceId = (services.json() as Array<{ code: string; id: string }>).find((service) => service.code === 'SMARTPHONE_REPAIR')!.id;
    currentActor = client;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', brand: 'GPS', model: 'Test' } });
    assert.equal(device.statusCode, 201);
    deviceId = device.json().id;
    const request = await app.inject({ method: 'POST', url: '/v1/service-requests', body: { serviceId: repairServiceId, deviceId, channel: 'HOME', title: 'Home intervention', problemDescription: 'Synthetic field request' } });
    assert.equal(request.statusCode, 201);
    requestId = request.json().id;

    const location = await app.inject({ method: 'POST', url: `/v1/service-requests/${requestId}/location`, body: { label: 'Domicile principal', addressLine: 'Synthetic address', city: 'Lubumbashi', latitude: 0.0001, longitude: 0.0001, accuracyMeters: 12, source: 'DEVICE_GPS', capturedAt: new Date().toISOString(), consentVersion: 'location-v1', locationConfirmed: true } });
    assert.equal(location.statusCode, 201);
    assert.equal(location.json().coverageStatus, 'COVERED');
    assert.equal(location.json().source, 'DEVICE_GPS');
    assert.equal(location.json().accuracyMeters, 12);
    assert.equal(typeof location.json().latitude, 'number');

    currentActor = coordinator;
    const invalidLatitude = await app.inject({ method: 'POST', url: '/v1/staff/service-zones', body: { code: `INVALID_ZONE_${Date.now()}`, city: 'Lubumbashi', name: 'Invalid', centerLatitude: 91, centerLongitude: 0, radiusMeters: 1000 } });
    assert.equal(invalidLatitude.statusCode, 400);
  });

  it('requires a future appointment, confirms it, dispatches an available technician, and records visit proof', async () => {
    currentActor = client;
    const startsAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
    const appointment = await app.inject({ method: 'POST', url: `/v1/service-requests/${requestId}/appointments`, body: { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() } });
    assert.equal(appointment.statusCode, 201);
    appointmentId = appointment.json().id;

    currentActor = coordinator;
    const confirmed = await app.inject({ method: 'POST', url: `/v1/staff/appointments/${appointmentId}/confirm`, body: {} });
    assert.equal(confirmed.statusCode, 201);
    assert.equal(confirmed.json().state, 'CONFIRMED');
    currentActor = client;
    const scheduledRequest = await app.inject({ method: 'GET', url: `/v1/service-requests/${requestId}` });
    assert.equal(scheduledRequest.statusCode, 200);
    assert.equal(scheduledRequest.json().state, 'SCHEDULED');
    assert.equal(scheduledRequest.json().appointmentId, appointmentId);
    assert.equal(scheduledRequest.json().clientStatus.code, 'SCHEDULED');

    currentActor = coordinator;
    const availability = await app.inject({ method: 'POST', url: '/v1/staff/technician-availability', body: { technicianAccountId: technician.id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() } });
    assert.equal(availability.statusCode, 201);
    currentActor = client;
    const windows = await app.inject({ method: 'GET', url: `/v1/service-requests/${requestId}/appointment-windows` });
    assert.equal(windows.statusCode, 200);
    assert.ok(windows.json().some((window: { startsAt: string; endsAt: string }) => window.startsAt === startsAt.toISOString() && window.endsAt === endsAt.toISOString()));
    assert.equal(JSON.stringify(windows.json()).includes(technician.id), false);

    currentActor = client;
    const progressBeforeAssignment = await app.inject({ method: 'GET', url: `/v1/service-requests/${requestId}/progress` });
    assert.equal(progressBeforeAssignment.statusCode, 200);
    assert.equal(progressBeforeAssignment.json().assignment, null);

    currentActor = coordinator;
    const assignment = await app.inject({ method: 'POST', url: '/v1/staff/field-assignments', body: { serviceRequestId: requestId, appointmentId, technicianAccountId: technician.id } });
    assert.equal(assignment.statusCode, 201);
    assignmentId = assignment.json().id;
    currentActor = client;
    const assignedRequest = await app.inject({ method: 'GET', url: `/v1/service-requests/${requestId}` });
    assert.equal(assignedRequest.statusCode, 200);
    assert.equal(assignedRequest.json().fieldAssignmentId, assignmentId);

    currentActor = client;
    const clientDenied = await app.inject({ method: 'GET', url: `/v1/staff/field-assignments/${assignmentId}` });
    assert.equal(clientDenied.statusCode, 403);

    currentActor = technician;
    const visible = await app.inject({ method: 'GET', url: `/v1/staff/field-assignments/${assignmentId}` });
    assert.equal(visible.statusCode, 200);
    assert.equal(visible.json().location.coverageStatus, 'COVERED');

    const enRoute = await app.inject({ method: 'POST', url: `/v1/staff/field-assignments/${assignmentId}/events`, body: { eventType: 'EN_ROUTE' } });
    assert.equal(enRoute.statusCode, 201);
    const arrived = await app.inject({ method: 'POST', url: `/v1/staff/field-assignments/${assignmentId}/events`, body: { eventType: 'ARRIVED' } });
    assert.equal(arrived.statusCode, 201);
    const started = await app.inject({ method: 'POST', url: `/v1/staff/field-assignments/${assignmentId}/events`, body: { eventType: 'STARTED' } });
    assert.equal(started.statusCode, 201);
    const missingReport = await app.inject({ method: 'POST', url: `/v1/staff/field-assignments/${assignmentId}/events`, body: { eventType: 'COMPLETED' } });
    assert.equal(missingReport.statusCode, 400);
    const completed = await app.inject({ method: 'POST', url: `/v1/staff/field-assignments/${assignmentId}/events`, body: { eventType: 'COMPLETED', report: 'Synthetic completion report', evidenceRef: 'synthetic-proof' } });
    assert.equal(completed.statusCode, 201);
    assert.equal(completed.json().state, 'COMPLETED');

    currentActor = client;
    const requestAfter = await app.inject({ method: 'GET', url: `/v1/service-requests/${requestId}` });
    assert.equal(requestAfter.statusCode, 200);
    assert.equal(requestAfter.json().state, 'COMPLETED');
    assert.equal(requestAfter.json().clientStatus.code, 'COMPLETED');
    const progress = await app.inject({ method: 'GET', url: `/v1/service-requests/${requestId}/progress` });
    assert.equal(progress.statusCode, 200);
    assert.equal(progress.json().assignment.state, 'COMPLETED');
    assert.equal(progress.json().assignment.location, undefined);
    assert.equal(JSON.stringify(progress.json()).includes('latitude'), false);
    assert.equal(JSON.stringify(progress.json()).includes(technician.id), false);
    await app.get(OutboxWorker).processOnce(100);
    const notifications = await app.inject({ method: 'GET', url: '/v1/notifications' });
    assert.equal(notifications.statusCode, 200);
    assert.ok(notifications.json().some((notification: { templateKey: string }) => notification.templateKey === 'appointment_confirmed'));
    assert.ok(notifications.json().some((notification: { templateKey: string }) => notification.templateKey === 'field_visit_completed'));
  });
});
