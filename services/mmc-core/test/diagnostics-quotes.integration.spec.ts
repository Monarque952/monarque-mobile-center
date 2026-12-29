import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import type { Actor } from '../src/modules/security/security.types.js';

describe('diagnostics and service quotes integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let clientA: Actor;
  let clientB: Actor;
  let technician: Actor;
  let admin: Actor;
  let currentActor: Actor;
  let caseId: string;
  let quoteOneId: string;
  let quoteTwoId: string;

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
      await identity.createIdentityLink({ kind: roles.includes('CLIENT') ? 'CLIENT' : 'STAFF', issuer: `https://quotes.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles });
      const actor = await identity.resolveActor(`https://quotes.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor, `actor ${name} should resolve`);
      return actor;
    };
    clientA = await create('Client A', ['CLIENT']);
    clientB = await create('Client B', ['CLIENT']);
    technician = await create('Technician', ['TECHNICIAN']);
    admin = await create('Admin', ['SUPER_ADMIN']);

    currentActor = clientA;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'COMPUTER', brand: 'Test', model: 'B2', description: 'Synthetic device' } });
    assert.equal(device.statusCode, 201);
    const createdCase = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId: device.json().id, caseType: 'REPAIR', title: 'Diagnostic case', problemDescription: 'Synthetic fault' } });
    assert.equal(createdCase.statusCode, 201);
    caseId = createdCase.json().id;

    currentActor = admin;
    for (const body of [{ toState: 'AWAITING_RECEPTION' }, { toState: 'RECEIVED', evidenceRef: 'deposit-proof-b3' }]) {
      const response = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body });
      assert.equal(response.statusCode, 201);
    }
    const assigned = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${caseId}/assign`, body: { technicianAccountId: technician.id } });
    assert.equal(assigned.statusCode, 201);
    currentActor = technician;
    const diagnosis = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'DIAGNOSIS' } });
    assert.equal(diagnosis.statusCode, 201);
  });

  after(async () => app.close());

  it('stores diagnostics as immutable revisions', async () => {
    currentActor = technician;
    const first = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${caseId}/diagnostics`, body: { summary: 'Initial finding', findings: 'Synthetic finding one', recommendedAction: 'Replace component' } });
    const second = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${caseId}/diagnostics`, body: { summary: 'Updated finding', findings: 'Synthetic finding two', recommendedAction: 'Replace component and test' } });
    assert.equal(first.statusCode, 201);
    assert.equal(second.statusCode, 201);
    assert.equal(first.json().revision, 1);
    assert.equal(second.json().revision, 2);
    const listed = await app.inject({ method: 'GET', url: `/v1/service-cases/${caseId}/diagnostics` });
    assert.equal(listed.statusCode, 200);
    assert.deepEqual(listed.json().map((diagnostic: { revision: number }) => diagnostic.revision), [2, 1]);
  });

  it('rejects monetary totals that do not equal their explicit line snapshots', async () => {
    currentActor = admin;
    const invalid = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${caseId}/quotes`, body: { currency: 'CDF', totalMinor: '150000', lineItems: [{ label: 'Diagnostic', amountMinor: '100000' }], terms: 'Synthetic terms' } });
    assert.equal(invalid.statusCode, 400);
  });

  it('issues versioned quotes with explicit currency and minor-unit snapshots', async () => {
    currentActor = admin;
    const first = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${caseId}/quotes`, body: { currency: 'CDF', totalMinor: '160000', travelFeeMinor: '10000', lineItems: [{ label: 'Diagnostic', amountMinor: '100000' }, { label: 'Repair', amountMinor: '50000' }], terms: 'Synthetic terms' } });
    assert.equal(first.statusCode, 201);
    quoteOneId = first.json().id;
    assert.equal(first.json().revision, 1);
    assert.equal(first.json().currency, 'CDF');
    assert.equal(first.json().totalMinor, '160000');
    assert.equal(first.json().travelFeeMinor, '10000');

    const expired = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${caseId}/quotes`, body: { currency: 'USD', totalMinor: '1', lineItems: [{ label: 'Invalid expiry', amountMinor: '1' }], terms: 'Synthetic terms', expiresAt: '2000-01-01T00:00:00.000Z' } });
    assert.equal(expired.statusCode, 400);

    const quoted = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'QUOTED' } });
    assert.equal(quoted.statusCode, 201);
    const second = await app.inject({ method: 'POST', url: `/v1/staff/service-cases/${caseId}/quotes`, body: { currency: 'USD', totalMinor: '2000', lineItems: [{ label: 'Repair', amountMinor: '2000' }], terms: 'Second synthetic terms' } });
    assert.equal(second.statusCode, 201);
    quoteTwoId = second.json().id;
    assert.equal(second.json().revision, 2);
  });

  it('protects quote ownership, rejects old revisions, and approves only after latest acceptance', async () => {
    currentActor = clientB;
    const crossClient = await app.inject({ method: 'GET', url: `/v1/service-cases/${caseId}/quotes` });
    assert.equal(crossClient.statusCode, 403);

    currentActor = clientA;
    const directApproval = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/transitions`, body: { toState: 'APPROVED' } });
    assert.equal(directApproval.statusCode, 400);
    const oldQuote = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/quotes/${quoteOneId}/accept` });
    assert.equal(oldQuote.statusCode, 409);
    const accepted = await app.inject({ method: 'POST', url: `/v1/service-cases/${caseId}/quotes/${quoteTwoId}/accept` });
    assert.equal(accepted.statusCode, 201);
    assert.equal(accepted.json().quote.status, 'ACCEPTED');
    assert.deepEqual(accepted.json().serviceCase, { id: caseId, state: 'APPROVED' });

    const quotes = await app.inject({ method: 'GET', url: `/v1/service-cases/${caseId}/quotes` });
    assert.equal(quotes.statusCode, 200);
    assert.equal(quotes.json()[0].status, 'ACCEPTED');
    assert.equal(quotes.json()[1].status, 'SUPERSEDED');
  });
});
