import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import type { Actor } from '../src/modules/security/security.types.js';

describe('operations console integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let client: Actor;
  let coordinator: Actor;
  let support: Actor;
  let technician: Actor;
  let currentActor: Actor;
  let requestId: string;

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
      await identity.createIdentityLink({ kind: roles.includes('CLIENT') ? 'CLIENT' : 'STAFF', issuer: `https://operations-console.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles });
      const actor = await identity.resolveActor(`https://operations-console.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor);
      return actor;
    };
    client = await create('Operations Client', ['CLIENT']);
    coordinator = await create('Operations Coordinator', ['FIELD_COORDINATOR']);
    support = await create('Operations Support', ['SUPPORT']);
    technician = await create('Operations Technician', ['TECHNICIAN']);
  });

  after(async () => app.close());

  it('returns a bounded operational read model without exposing exact GPS coordinates', async () => {
    const services = await app.inject({ method: 'GET', url: '/v1/public/services' });
    assert.equal(services.statusCode, 200);
    const service = (services.json() as Array<{ id: string; code: string }>).find((item) => item.code === 'SMARTPHONE_REPAIR');
    assert.ok(service);
    currentActor = client;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', brand: 'Synthetic', model: 'P4' } });
    assert.equal(device.statusCode, 201);
    const request = await app.inject({ method: 'POST', url: '/v1/service-requests', body: { serviceId: service.id, deviceId: device.json().id, channel: 'HOME', title: 'Console test request', problemDescription: 'Synthetic request for P4' } });
    assert.equal(request.statusCode, 201);
    requestId = request.json().id;

    currentActor = coordinator;
    const zone = await app.inject({ method: 'POST', url: '/v1/staff/service-zones', body: { code: `P4_ZONE_${Date.now()}`, city: 'Lubumbashi', name: 'P4 synthetic zone', centerLatitude: 0, centerLongitude: 0, radiusMeters: 1000 } });
    assert.equal(zone.statusCode, 201);
    currentActor = client;
    const location = await app.inject({ method: 'POST', url: `/v1/service-requests/${requestId}/location`, body: { label: 'P4 synthetic location', addressLine: 'P4 address', city: 'Lubumbashi', latitude: 0, longitude: 0, accuracyMeters: 10, source: 'DEVICE_GPS', capturedAt: new Date().toISOString(), consentVersion: 'location-v1', locationConfirmed: true } });
    assert.equal(location.statusCode, 201);

    const startsAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
    const appointment = await app.inject({ method: 'POST', url: `/v1/service-requests/${requestId}/appointments`, body: { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() } });
    assert.equal(appointment.statusCode, 201);
    const appointmentId = appointment.json().id as string;
    currentActor = coordinator;
    assert.equal((await app.inject({ method: 'POST', url: `/v1/staff/appointments/${appointmentId}/confirm`, body: {} })).statusCode, 201);
    assert.equal((await app.inject({ method: 'POST', url: '/v1/staff/technician-availability', body: { technicianAccountId: technician.id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() } })).statusCode, 201);
    const assignment = await app.inject({ method: 'POST', url: '/v1/staff/field-assignments', body: { serviceRequestId: requestId, appointmentId, technicianAccountId: technician.id } });
    assert.equal(assignment.statusCode, 201);

    currentActor = coordinator;
    const response = await app.inject({ method: 'GET', url: `/v1/staff/operations/overview?from=${encodeURIComponent(new Date(Date.now() - 60 * 60 * 1000).toISOString())}&to=${encodeURIComponent(new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString())}` });
    assert.equal(response.statusCode, 200);
    const body = response.json() as { metrics: { openRequests: number }; queue: Array<Record<string, unknown>>; blockedRequests: unknown[]; calendar: unknown[]; activeAssignments: unknown[] };
    assert.ok(body.metrics.openRequests >= 1);
    const item = body.queue.find((candidate) => candidate.id === requestId);
    assert.ok(item);
    assert.equal('latitude' in item!, false);
    assert.equal('longitude' in item!, false);
    assert.ok(Array.isArray(body.blockedRequests));
    assert.ok(body.calendar.some((candidate) => (candidate as { id: string }).id === appointmentId));
    assert.ok(body.activeAssignments.some((candidate) => (candidate as { id: string }).id === assignment.json().id));

    currentActor = support;
    assert.equal((await app.inject({ method: 'GET', url: '/v1/staff/operations/overview' })).statusCode, 200);
  });

  it('denies the global operational read model to clients and technicians and rejects oversized windows', async () => {
    currentActor = client;
    assert.equal((await app.inject({ method: 'GET', url: '/v1/staff/operations/overview' })).statusCode, 403);
    currentActor = technician;
    assert.equal((await app.inject({ method: 'GET', url: '/v1/staff/operations/overview' })).statusCode, 403);
    currentActor = coordinator;
    assert.equal((await app.inject({ method: 'GET', url: '/v1/staff/operations/overview?from=2025-01-01T00:00:00.000Z&to=2025-03-01T00:00:00.000Z' })).statusCode, 400);
  });
});
