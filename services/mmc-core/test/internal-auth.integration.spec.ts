import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';

describe('internal MMC authentication', () => {
  let app: NestNodeApplication;
  const email = `auth-${Date.now()}@example.test`;
  const password = 'A-local-password-2026!';

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
  });

  after(async () => app.close());

  it('registers a client without an external identity provider', async () => {
    const response = await app.inject({ method: 'POST', url: '/v1/auth/register', body: { displayName: 'Local Client', email, password } });
    assert.equal(response.statusCode, 201);
    assert.equal(response.json().email, email);
  });

  it('rejects weak passwords and duplicate emails', async () => {
    const weak = await app.inject({ method: 'POST', url: '/v1/auth/register', body: { displayName: 'Weak', email: `weak-${email}`, password: 'short' } });
    assert.equal(weak.statusCode, 409);
    const duplicate = await app.inject({ method: 'POST', url: '/v1/auth/register', body: { displayName: 'Duplicate', email, password } });
    assert.equal(duplicate.statusCode, 409);
  });

  it('creates an HttpOnly session, authenticates /v1/me, and revokes it on logout', async () => {
    const login = await app.inject({ method: 'POST', url: '/v1/auth/login', body: { email, password } });
    assert.equal(login.statusCode, 201);
    const setCookie = login.headers['set-cookie'];
    assert.ok(setCookie);
    const cookieHeader = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    assert.ok(cookieHeader);
    const cookie = cookieHeader.split(';')[0];
    assert.match(cookieHeader, /HttpOnly/);

    const me = await app.inject({ method: 'GET', url: '/v1/me', headers: { cookie } });
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().displayName, 'Local Client');

    const logout = await app.inject({ method: 'POST', url: '/v1/auth/logout', headers: { cookie } });
    assert.equal(logout.statusCode, 201);
    const afterLogout = await app.inject({ method: 'GET', url: '/v1/me', headers: { cookie } });
    assert.equal(afterLogout.statusCode, 401);
  });

  it('does not reveal whether a password or account is wrong', async () => {
    const wrong = await app.inject({ method: 'POST', url: '/v1/auth/login', body: { email, password: 'incorrect-password' } });
    const missing = await app.inject({ method: 'POST', url: '/v1/auth/login', body: { email: 'missing@example.test', password: 'incorrect-password' } });
    assert.equal(wrong.statusCode, 401);
    assert.equal(missing.statusCode, 401);
    assert.equal(wrong.json().message, missing.json().message);
  });
});
