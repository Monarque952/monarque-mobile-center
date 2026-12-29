import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import type { Actor } from '../src/modules/security/security.types.js';

describe('identity and authorization API integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let clientA: Actor;
  let clientB: Actor;
  let clientC: Actor;
  let support: Actor;
  let admin: Actor;
  let currentActor: Actor;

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
    const create = async (name: string, kind: 'CLIENT' | 'STAFF', roles: Actor['roles']) => {
      const created = await identity.createIdentityLink({
        kind,
        issuer: `https://issuer.test/${suffix}`,
        subject: `${name}-${suffix}`,
        displayName: name,
        roles,
      });
      const actor = await identity.resolveActor(`https://issuer.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor, `actor ${created.id} should resolve`);
      return actor;
    };
    clientA = await create('Client A', 'CLIENT', ['CLIENT']);
    clientB = await create('Client B', 'CLIENT', ['CLIENT']);
    clientC = await create('Client C', 'CLIENT', ['CLIENT']);
    support = await create('Support', 'STAFF', ['SUPPORT']);
    admin = await create('Admin', 'STAFF', ['SUPER_ADMIN']);
  });

  after(async () => app.close());

  it('returns the authenticated actor and derived permissions', async () => {
    currentActor = clientA;
    const me = await app.inject({ method: 'GET', url: '/v1/me' });
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().id, clientA.id);

    const updated = await app.inject({ method: 'PATCH', url: '/v1/me/profile', body: { displayName: 'Client A Updated', phone: '+243812345678', city: 'Lubumbashi', address: 'Avenue Synthétique 1' } });
    assert.equal(updated.statusCode, 200);
    assert.equal(updated.json().displayName, 'Client A Updated');

    const permissions = await app.inject({ method: 'GET', url: '/v1/me/permissions' });
    assert.equal(permissions.statusCode, 200);
    assert.deepEqual(permissions.json(), { permissions: ['profile:read:self'] });

    const profile = await app.inject({ method: 'GET', url: '/v1/me/profile' });
    assert.equal(profile.json().city, 'Lubumbashi');
    const preferences = await app.inject({ method: 'GET', url: '/v1/me/preferences' });
    assert.equal(preferences.json().emailEnabled, true);
    const changed = await app.inject({ method: 'PATCH', url: '/v1/me/preferences', body: { emailEnabled: false } });
    assert.equal(changed.json().emailEnabled, false);
  });

  it('allows a client to read only its own profile', async () => {
    currentActor = clientA;
    const own = await app.inject({ method: 'GET', url: `/v1/customers/${clientA.id}/profile` });
    assert.equal(own.statusCode, 200);
    const other = await app.inject({ method: 'GET', url: `/v1/customers/${clientB.id}/profile` });
    assert.equal(other.statusCode, 403);
  });

  it('allows support to read a customer profile but denies customer staff mutations', async () => {
    currentActor = support;
    const profile = await app.inject({ method: 'GET', url: `/v1/customers/${clientB.id}/profile` });
    assert.equal(profile.statusCode, 200);

    currentActor = clientA;
    const denied = await app.inject({ method: 'POST', url: `/v1/staff/accounts/${clientB.id}/suspend` });
    assert.equal(denied.statusCode, 403);
  });

  it('provides administrative account CRUD without deleting identity history', async () => {
    currentActor = admin;
    const list = await app.inject({ method: 'GET', url: '/v1/staff/accounts' });
    assert.equal(list.statusCode, 200);
    assert.ok(list.json().some((account: { id: string; roles?: string[] }) => account.id === clientA.id && account.roles?.includes('CLIENT')));
    const detail = await app.inject({ method: 'GET', url: `/v1/staff/accounts/${clientA.id}` });
    assert.equal(detail.statusCode, 200);
    const granted = await app.inject({ method: 'POST', url: `/v1/staff/accounts/${clientA.id}/roles`, body: { role: 'SUPPORT' } });
    assert.equal(granted.statusCode, 201);
    const revoked = await app.inject({ method: 'DELETE', url: `/v1/staff/accounts/${clientA.id}/roles/SUPPORT` });
    assert.equal(revoked.statusCode, 200);
    assert.equal(revoked.json().revoked, true);
  });

  it('allows an administrator to suspend an account and blocks its future authentication', async () => {
    currentActor = admin;
    const suspended = await app.inject({ method: 'POST', url: `/v1/staff/accounts/${clientB.id}/suspend` });
    assert.equal(suspended.statusCode, 201);
    assert.deepEqual(suspended.json(), { id: clientB.id, status: 'SUSPENDED' });
    const resolved = await identity.resolveActor(clientB.issuer, clientB.subject);
    assert.equal(resolved?.status, 'SUSPENDED');
  });

  it('closes a client account without destroying historical identity data', async () => {
    currentActor = clientC;
    const missingConfirmation = await app.inject({ method: 'DELETE', url: '/v1/me/account' });
    assert.equal(missingConfirmation.statusCode, 400);
    const rejected = await app.inject({ method: 'DELETE', url: '/v1/me/account', body: { confirmation: 'NON' } });
    assert.equal(rejected.statusCode, 400);
    const closed = await app.inject({ method: 'DELETE', url: '/v1/me/account', body: { confirmation: 'CLOTURER' } });
    assert.equal(closed.statusCode, 200);
    assert.deepEqual(closed.json(), { id: clientC.id, status: 'CLOSED', historicalDataRetained: true });

    const account = await identity.getAccount(clientC.id);
    assert.equal(account?.status, 'CLOSED');
    assert.equal(account?.displayName, 'Deleted account');
    assert.equal(account?.email, null);
    assert.equal(account?.phone, null);
    const resolved = await identity.resolveActor(clientC.issuer, clientC.subject);
    assert.equal(resolved?.status, 'CLOSED');
  });
});
