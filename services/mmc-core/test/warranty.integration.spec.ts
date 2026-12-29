import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import type { Actor } from '../src/modules/security/security.types.js';
import { DatabaseService } from '../src/platform/database/database.service.js';
import { outboxEvents, serviceCases, warrantyStateEvents } from '../src/platform/database/schema.js';

describe('warranty and after-sales integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let database: DatabaseService;
  let clientA: Actor;
  let clientB: Actor;
  let support: Actor;
  let technician: Actor;
  let admin: Actor;
  let currentActor: Actor;
  let serviceCaseId: string;
  let warrantyCaseId: string;
  let resolutionId: string;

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
    database = app.get(DatabaseService);
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const create = async (name: string, kind: 'CLIENT' | 'STAFF', roles: Actor['roles']) => {
      await identity.createIdentityLink({ kind, issuer: `https://warranty.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles });
      const actor = await identity.resolveActor(`https://warranty.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor, `actor ${name} should resolve`);
      return actor;
    };
    clientA = await create('Client A', 'CLIENT', ['CLIENT']);
    clientB = await create('Client B', 'CLIENT', ['CLIENT']);
    support = await create('Support', 'STAFF', ['SUPPORT']);
    technician = await create('Technician', 'STAFF', ['TECHNICIAN']);
    admin = await create('Admin', 'STAFF', ['SUPER_ADMIN']);

    currentActor = clientA;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', model: 'Warranty test' } });
    const created = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId: device.json().id, caseType: 'REPAIR', title: 'Warranty origin', problemDescription: 'Synthetic issue' } });
    serviceCaseId = created.json().id;
    await database.db.update(serviceCases).set({ state: 'RETURNED' }).where(eq(serviceCases.id, serviceCaseId));
  });

  after(async () => app.close());

  it('requires exactly one origin and keeps the claim owned by the client', async () => {
    currentActor = clientA;
    const noOrigin = await app.inject({ method: 'POST', url: '/v1/warranty-cases', body: { title: 'Missing origin', description: 'Synthetic' } });
    const twoOrigins = await app.inject({ method: 'POST', url: '/v1/warranty-cases', body: { serviceCaseId, externalOrderId: 'order-both', title: 'Two origins', description: 'Synthetic' } });
    assert.equal(noOrigin.statusCode, 400);
    assert.equal(twoOrigins.statusCode, 400);

    const created = await app.inject({ method: 'POST', url: '/v1/warranty-cases', body: { serviceCaseId, title: 'Screen issue claim', description: 'Synthetic claim description', evidenceRef: 'client-proof-reference' } });
    assert.equal(created.statusCode, 201);
    warrantyCaseId = created.json().id;
    assert.equal(created.json().status, 'OPENED');
    assert.equal(created.json().eligibilityStatus, 'UNASSESSED');
    const initialEvent = await database.db.select({ evidenceRef: warrantyStateEvents.evidenceRef }).from(warrantyStateEvents).where(eq(warrantyStateEvents.warrantyCaseId, warrantyCaseId));
    assert.equal(initialEvent[0]?.evidenceRef, 'client-proof-reference');
    currentActor = clientB;
    const foreign = await app.inject({ method: 'GET', url: `/v1/warranty-cases/${warrantyCaseId}` });
    assert.equal(foreign.statusCode, 403);
  });

  it('rejects a SAV opened before the related service is returned', async () => {
    currentActor = clientA;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', model: 'Not returned' } });
    const created = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId: device.json().id, caseType: 'REPAIR', title: 'Open origin', problemDescription: 'Synthetic issue' } });
    const response = await app.inject({ method: 'POST', url: '/v1/warranty-cases', body: { serviceCaseId: created.json().id, title: 'Premature SAV', description: 'Synthetic claim' } });
    assert.equal(response.statusCode, 400);
  });

  it('runs the SAV state machine and requires evidence and a resolution decision', async () => {
    currentActor = support;
    for (const body of [{ toState: 'TRIAGE' }, { toState: 'EVIDENCE_REQUIRED' }]) {
      const response = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body });
      assert.equal(response.statusCode, 201);
    }
    const missingEvidence = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body: { toState: 'IN_REVIEW' } });
    assert.equal(missingEvidence.statusCode, 400);
    const reviewed = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body: { toState: 'IN_REVIEW', evidenceRef: 'synthetic-evidence' } });
    assert.equal(reviewed.statusCode, 201);

    const offered = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/resolutions`, body: { resolutionType: 'REPAIR', description: 'Review repair under the applicable policy' } });
    assert.equal(offered.statusCode, 201);
    resolutionId = offered.json().id;
    const noOfferState = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body: { toState: 'RESOLUTION_OFFERED' } });
    assert.equal(noOfferState.statusCode, 201);
    currentActor = clientA;
    const accepted = await app.inject({ method: 'POST', url: `/v1/warranty-cases/${warrantyCaseId}/resolutions/${resolutionId}/accept` });
    assert.equal(accepted.statusCode, 201);
    assert.deepEqual(accepted.json().warrantyCase, { id: warrantyCaseId, status: 'APPROVED' });
  });

  it('enforces execution evidence, closure reason, assignment ACL and outbox emission', async () => {
    currentActor = admin;
    const assigned = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/assign`, body: { staffAccountId: technician.id } });
    assert.equal(assigned.statusCode, 201);
    currentActor = technician;
    const visible = await app.inject({ method: 'GET', url: `/v1/warranty-cases/${warrantyCaseId}` });
    assert.equal(visible.statusCode, 200);

    currentActor = support;
    const executing = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body: { toState: 'EXECUTING' } });
    assert.equal(executing.statusCode, 201);
    const missingResolutionEvidence = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body: { toState: 'RESOLVED' } });
    assert.equal(missingResolutionEvidence.statusCode, 400);
    const resolved = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body: { toState: 'RESOLVED', evidenceRef: 'resolution-proof' } });
    assert.equal(resolved.statusCode, 201);
    const missingReason = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body: { toState: 'CLOSED' } });
    assert.equal(missingReason.statusCode, 400);
    const closed = await app.inject({ method: 'POST', url: `/v1/staff/warranty-cases/${warrantyCaseId}/transitions`, body: { toState: 'CLOSED', reason: 'Synthetic closure' } });
    assert.equal(closed.statusCode, 201);
    const outbox = await database.db.select({ eventType: outboxEvents.eventType }).from(outboxEvents).where(and(eq(outboxEvents.aggregateType, 'warranty_case'), eq(outboxEvents.aggregateId, warrantyCaseId)));
    assert.ok(outbox.length >= 5);
  });

  it('accepts an external order reference without pretending to verify the future commerce system', async () => {
    currentActor = clientA;
    const created = await app.inject({ method: 'POST', url: '/v1/warranty-cases', body: { externalOrderId: 'future-medusa-order-reference', title: 'Future order SAV', description: 'Awaiting external verification' } });
    assert.equal(created.statusCode, 201);
    assert.equal(created.json().externalOrderId, 'future-medusa-order-reference');
    assert.equal(created.json().eligibilityStatus, 'UNASSESSED');
  });
});
