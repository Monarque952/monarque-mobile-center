import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import type { Actor } from '../src/modules/security/security.types.js';

describe('service catalog and service requests integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let clientA: Actor;
  let clientB: Actor;
  let admin: Actor;
  let currentActor: Actor;
  let repairServiceId: string;
  let unlockServiceId: string;
  let requestId: string;
  let rejectedRequestId: string;
  let deviceId: string;

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(AuthGuard)
      .useValue({
        canActivate: (context: { switchToHttp: () => { getRequest: () => { actor?: Actor } } }) => {
          context.switchToHttp().getRequest().actor = currentActor;
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
    identity = app.get(IdentityService);
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const create = async (name: string, roles: Actor['roles']) => {
      await identity.createIdentityLink({ kind: roles.includes('CLIENT') ? 'CLIENT' : 'STAFF', issuer: `https://service-requests.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles });
      const actor = await identity.resolveActor(`https://service-requests.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor);
      return actor;
    };
    clientA = await create('Request Client A', ['CLIENT']);
    clientB = await create('Request Client B', ['CLIENT']);
    admin = await create('Request Admin', ['SUPER_ADMIN']);
  });

  after(async () => app.close());

  it('exposes only active catalog services and protects staff CRUD', async () => {
    const publicList = await app.inject({ method: 'GET', url: '/v1/public/services' });
    assert.equal(publicList.statusCode, 200);
    const services = publicList.json() as Array<{ id: string; code: string; active: boolean }>;
    assert.ok(services.some((service) => service.code === 'SMARTPHONE_REPAIR'));
    repairServiceId = services.find((service) => service.code === 'SMARTPHONE_REPAIR')!.id;
    unlockServiceId = services.find((service) => service.code === 'LEGAL_UNLOCK')!.id;

    currentActor = clientA;
    const denied = await app.inject({ method: 'POST', url: '/v1/staff/service-catalog', body: { code: 'CLIENT_MUST_FAIL', category: 'OTHER', name: 'Denied', description: 'Denied', requiresDevice: false } });
    assert.equal(denied.statusCode, 403);

    currentActor = admin;
    const created = await app.inject({ method: 'POST', url: '/v1/staff/service-catalog', body: { code: `TEST_MANUAL_${Date.now()}`, category: 'OTHER', name: 'Synthetic manual service', description: 'Synthetic service', requiresDevice: false } });
    assert.equal(created.statusCode, 201);
    const deactivated = await app.inject({ method: 'DELETE', url: `/v1/staff/service-catalog/${created.json().id}` });
    assert.equal(deactivated.statusCode, 200);
    const hidden = await app.inject({ method: 'GET', url: `/v1/public/services/${created.json().id}` });
    assert.equal(hidden.statusCode, 404);
  });

  it('requires a client account and validates active service/device rules', async () => {
    currentActor = admin;
    const staffRequest = await app.inject({ method: 'POST', url: '/v1/service-requests', body: { serviceId: repairServiceId, channel: 'HOME', title: 'Staff must fail', problemDescription: 'Synthetic' } });
    assert.equal(staffRequest.statusCode, 403);

    currentActor = clientA;
    const missingDevice = await app.inject({ method: 'POST', url: '/v1/service-requests', body: { serviceId: unlockServiceId, channel: 'HOME', title: 'Unlock without device', problemDescription: 'Synthetic' } });
    assert.equal(missingDevice.statusCode, 400);

    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', brand: 'Request', model: 'A1', serialNumber: `REQUEST-${Date.now()}` } });
    assert.equal(device.statusCode, 201);
    deviceId = device.json().id;
    const created = await app.inject({ method: 'POST', url: '/v1/service-requests', body: { serviceId: repairServiceId, deviceId, channel: 'HOME', title: 'Home screen repair', problemDescription: 'Synthetic screen failure' } });
    assert.equal(created.statusCode, 201);
    requestId = created.json().id;
    assert.equal(created.json().state, 'SUBMITTED');
    assert.equal(created.json().customerAccountId, clientA.id);
  });

  it('enforces ownership and supports qualification and conversion to a service case', async () => {
    currentActor = clientB;
    const crossClient = await app.inject({ method: 'GET', url: `/v1/service-requests/${requestId}` });
    assert.equal(crossClient.statusCode, 403);

    currentActor = admin;
    currentActor = clientA;
    const requestToReject = await app.inject({ method: 'POST', url: '/v1/service-requests', body: { serviceId: repairServiceId, deviceId, channel: 'STORE', title: 'Request to reject', problemDescription: 'Synthetic rejection' } });
    assert.equal(requestToReject.statusCode, 201);
    rejectedRequestId = requestToReject.json().id;

    currentActor = admin;
    const missingReason = await app.inject({ method: 'POST', url: `/v1/staff/service-requests/${rejectedRequestId}/reject`, body: { reason: '' } });
    assert.equal(missingReason.statusCode, 400);
    const rejected = await app.inject({ method: 'POST', url: `/v1/staff/service-requests/${rejectedRequestId}/reject`, body: { reason: 'Synthetic out-of-scope request' } });
    assert.equal(rejected.statusCode, 201);
    assert.equal(rejected.json().state, 'DECLINED');

    const qualified = await app.inject({ method: 'POST', url: `/v1/staff/service-requests/${requestId}/qualify`, body: { state: 'QUALIFYING' } });
    assert.equal(qualified.statusCode, 201);
    assert.equal(qualified.json().state, 'QUALIFYING');

    const converted = await app.inject({ method: 'POST', url: `/v1/staff/service-requests/${requestId}/convert-to-case`, body: { deviceId } });
    assert.equal(converted.statusCode, 201);
    assert.equal(converted.json().state, 'ACCEPTED');
    assert.ok(converted.json().serviceCaseId);

    const duplicate = await app.inject({ method: 'POST', url: `/v1/staff/service-requests/${requestId}/convert-to-case`, body: { deviceId } });
    assert.equal(duplicate.statusCode, 409);

    currentActor = clientA;
    const own = await app.inject({ method: 'GET', url: `/v1/service-requests/${requestId}` });
    assert.equal(own.statusCode, 200);
    assert.equal(own.json().serviceCaseId, converted.json().serviceCaseId);
  });
});
