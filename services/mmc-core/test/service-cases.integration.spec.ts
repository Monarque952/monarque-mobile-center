import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import type { Actor } from '../src/modules/security/security.types.js';

describe('devices and service cases integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let clientA: Actor;
  let clientB: Actor;
  let technician: Actor;
  let otherTechnician: Actor;
  let admin: Actor;
  let currentActor: Actor;
  let deviceId: string;
  let caseId: string;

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
      await identity.createIdentityLink({ kind: roles.includes('CLIENT') ? 'CLIENT' : 'STAFF', issuer: `https://service-cases.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles });
      const actor = await identity.resolveActor(`https://service-cases.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor, `actor ${name} should resolve`);
      return actor;
    };
    clientA = await create('Client A', ['CLIENT']);
    clientB = await create('Client B', ['CLIENT']);
    technician = await create('Technician', ['TECHNICIAN']);
    otherTechnician = await create('Other Technician', ['TECHNICIAN']);
    admin = await create('Admin', ['SUPER_ADMIN']);
  });

  after(async () => app.close());

  it('creates an owned device and service case without any stock field', async () => {
    currentActor = clientA;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', brand: 'Test', model: 'A1', serialNumber: 'SERIAL-TEST', imei: 'IMEI-TEST', description: 'Synthetic device' } });
    assert.equal(device.statusCode, 201);
    deviceId = device.json().id;
    assert.equal(Object.hasOwn(device.json(), 'quantity'), false);

    const updatedDevice = await app.inject({ method: 'PATCH', url: `/v1/devices/${deviceId}`, body: { model: 'A1-Pro', description: 'Updated synthetic device' } });
    assert.equal(updatedDevice.statusCode, 200);
    assert.equal(updatedDevice.json().model, 'A1-Pro');

    const created = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId, caseType: 'REPAIR', title: 'Screen issue', problemDescription: 'Synthetic failure' } });
    assert.equal(created.statusCode, 201);
    caseId = created.json().id;
    assert.equal(created.json().state, 'REQUESTED');
    assert.equal(created.json().deviceBrand, 'Test');
    assert.equal(created.json().deviceModel, 'A1-Pro');
    assert.equal(created.json().deviceImei, 'IMEI-TEST');
    assert.deepEqual(created.json().allowedNextStates, []);
    assert.deepEqual(created.json().clientStatus, { code: 'RECEIVED', label: 'Dossier reçu', nextAction: 'WAIT_FOR_MMC' });
    assert.equal(created.json().timeline.length, 1);
    assert.equal(created.json().timeline[0].toState, 'REQUESTED');

    const updatedCase = await app.inject({ method: 'PATCH', url: `/v1/service-cases/${caseId}`, body: { title: 'Updated screen issue' } });
    assert.equal(updatedCase.statusCode, 200);
    assert.equal(updatedCase.json().title, 'Updated screen issue');

    const clientOperationalTransition = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'AWAITING_RECEPTION' } });
    assert.equal(clientOperationalTransition.statusCode, 403);
  });

  it('rejects staff actors from client device and service-case creation', async () => {
    currentActor = admin;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', brand: 'Staff must fail', model: 'Synthetic' } });
    assert.equal(device.statusCode, 403);
    const serviceCase = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId: 'not-a-client-device', caseType: 'REPAIR', title: 'Staff must fail', problemDescription: 'Synthetic' } });
    assert.equal(serviceCase.statusCode, 403);
    const update = await app.inject({ method: 'PATCH', url: `/v1/service-cases/${caseId}`, body: { title: 'Staff must fail' } });
    assert.equal(update.statusCode, 403);
  });

  it('blocks cross-client access to the device and service case', async () => {
    currentActor = clientB;
    const device = await app.inject({ method: 'GET', url: `/v1/devices/${deviceId}` });
    const serviceCase = await app.inject({ method: 'GET', url: `/v1/service-cases/${caseId}` });
    assert.equal(device.statusCode, 403);
    assert.equal(serviceCase.statusCode, 403);
    const deniedCaseUpdate = await app.inject({ method: 'PATCH', url: `/v1/service-cases/${caseId}`, body: { title: 'Cross-client update' } });
    const deniedDeviceUpdate = await app.inject({ method: 'PATCH', url: `/v1/devices/${deviceId}`, body: { model: 'Cross-client update' } });
    assert.equal(deniedCaseUpdate.statusCode, 403);
    assert.equal(deniedDeviceUpdate.statusCode, 404);
  });

  it('requires a valid server transition and deposit evidence', async () => {
    currentActor = admin;
    const awaitingReception = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'AWAITING_RECEPTION' } });
    assert.equal(awaitingReception.statusCode, 201);
    assert.deepEqual(awaitingReception.json().allowedNextStates, ['RECEIVED']);
    assert.equal(awaitingReception.json().clientStatus.nextAction, 'BRING_DEVICE_TO_MMC');
    assert.equal(awaitingReception.json().timeline.at(-1).toState, 'AWAITING_RECEPTION');
    const missingEvidence = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'RECEIVED' } });
    assert.equal(missingEvidence.statusCode, 400);
    const received = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'RECEIVED', evidenceRef: 'deposit-proof-test' } });
    assert.equal(received.statusCode, 201);
    const invalid = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'RETURNED', evidenceRef: 'return-proof-test' } });
    assert.equal(invalid.statusCode, 400);
  });

  it('restricts operational access to the assigned technician', async () => {
    currentActor = admin;
    const assigned = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${caseId}/assign`, body: { technicianAccountId: technician.id } });
    assert.equal(assigned.statusCode, 201);

    currentActor = otherTechnician;
    const denied = await app.inject({ method: 'GET', url: `/v1/service-cases/${caseId}` });
    assert.equal(denied.statusCode, 403);

    currentActor = technician;
    const visible = await app.inject({ method: 'GET', url: `/v1/service-cases/${caseId}` });
    assert.equal(visible.statusCode, 200);
    const diagnosis = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'DIAGNOSIS', reason: 'Synthetic intake complete' } });
    assert.equal(diagnosis.statusCode, 201);
  });

  it('requires verified ownership before any unlock work', async () => {
    currentActor = clientA;
    const unlockCase = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId, caseType: 'UNLOCK', title: 'Authorized unlock', problemDescription: 'Synthetic request' } });
    assert.equal(unlockCase.statusCode, 201);
    const unlockId = unlockCase.json().id;

    currentActor = admin;
    await app.inject({ method: 'POST', url: `/v1/service-cases/${unlockId}/transitions`, body: { toState: 'AWAITING_RECEPTION' } });
    const deniedReception = await app.inject({ method: 'POST', url: `/v1/service-cases/${unlockId}/transitions`, body: { toState: 'RECEIVED', evidenceRef: 'deposit-proof-unlock' } });
    assert.equal(deniedReception.statusCode, 403);
    const verified = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${unlockId}/ownership-proof/verify`, body: { evidenceRef: 'ownership-proof-test' } });
    assert.equal(verified.statusCode, 201);
    const received = await app.inject({ method: 'POST', url: `/v1/service-cases/${unlockId}/transitions`, body: { toState: 'RECEIVED', evidenceRef: 'deposit-proof-unlock' } });
    assert.equal(received.statusCode, 201);
  });

  it('archives a device instead of destroying historical data', async () => {
    currentActor = clientA;
    const archived = await app.inject({ method: 'DELETE', url: `/v1/devices/${deviceId}` });
    assert.equal(archived.statusCode, 200);
    assert.equal(archived.json().archived, true);
    const listed = await app.inject({ method: 'GET', url: '/v1/devices' });
    assert.equal(listed.statusCode, 200);
    assert.equal(listed.json().some((device: { id: string }) => device.id === deviceId), false);
    const blockedCase = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId, caseType: 'REPAIR', title: 'Archived device', problemDescription: 'Must be rejected' } });
    assert.equal(blockedCase.statusCode, 404);
    const historicalCase = await app.inject({ method: 'GET', url: `/v1/service-cases/${caseId}` });
    assert.equal(historicalCase.statusCode, 200);
  });
});
