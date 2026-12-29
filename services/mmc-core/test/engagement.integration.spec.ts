import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import type { Actor } from '../src/modules/security/security.types.js';
import { DatabaseService } from '../src/platform/database/database.service.js';
import { serviceCases } from '../src/platform/database/schema.js';

describe('P6 acquisition and fidélisation integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let database: DatabaseService;
  let clientA: Actor;
  let clientB: Actor;
  let staff: Actor;
  let currentActor: Actor;
  let serviceCaseId: string;
  let callbackId: string;

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideGuard(AuthGuard).useValue({
      canActivate: (context: { switchToHttp: () => { getRequest: () => { actor?: Actor } } }) => { context.switchToHttp().getRequest().actor = currentActor; return true; },
    }).compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
    identity = app.get(IdentityService);
    database = app.get(DatabaseService);
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const create = async (name: string, kind: 'CLIENT' | 'STAFF', roles: Actor['roles']) => {
      await identity.createIdentityLink({ kind, issuer: `https://engagement.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles });
      const actor = await identity.resolveActor(`https://engagement.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor);
      return actor;
    };
    clientA = await create('Engagement A', 'CLIENT', ['CLIENT']);
    clientB = await create('Engagement B', 'CLIENT', ['CLIENT']);
    staff = await create('Engagement Support', 'STAFF', ['SUPPORT']);
    currentActor = clientA;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', model: 'Feedback test' } });
    const serviceCase = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId: device.json().id, caseType: 'REPAIR', title: 'Feedback origin', problemDescription: 'Synthetic completed service' } });
    serviceCaseId = serviceCase.json().id;
    await database.db.update(serviceCases).set({ state: 'RETURNED' }).where(eq(serviceCases.id, serviceCaseId));
  });

  after(async () => app.close());

  it('captures a callback request with ownership and staff lifecycle', async () => {
    currentActor = clientA;
    const created = await app.inject({ method: 'POST', url: '/v1/callback-requests', body: { reason: 'Je souhaite être rappelé pour un devis', preferredChannel: 'PHONE' } });
    assert.equal(created.statusCode, 201);
    callbackId = created.json().id;
    currentActor = clientB;
    assert.equal((await app.inject({ method: 'GET', url: `/v1/callback-requests/${callbackId}` })).statusCode, 403);
    currentActor = staff;
    const resolved = await app.inject({ method: 'POST', url: `/v1/staff/callback-requests/${callbackId}/status`, body: { status: 'COMPLETED' } });
    assert.equal(resolved.statusCode, 201);
    assert.equal(resolved.json().status, 'COMPLETED');
  });

  it('allows one feedback only after return and protects cross-client access', async () => {
    currentActor = clientA;
    const created = await app.inject({ method: 'POST', url: `/v1/service-cases/${serviceCaseId}/feedback`, body: { rating: 5, comment: 'Service clair et ponctuel' } });
    assert.equal(created.statusCode, 201);
    currentActor = clientB;
    assert.equal((await app.inject({ method: 'GET', url: `/v1/service-cases/${serviceCaseId}/feedback` })).statusCode, 403);
    currentActor = clientA;
    assert.equal((await app.inject({ method: 'POST', url: `/v1/service-cases/${serviceCaseId}/feedback`, body: { rating: 4 } })).statusCode, 409);
  });
});
