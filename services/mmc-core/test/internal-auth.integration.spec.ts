import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { DatabaseService } from '../src/platform/database/database.service.js';
import { outboxEvents, rateLimitBuckets } from '../src/platform/database/schema.js';
import { desc, eq, like } from 'drizzle-orm';

describe('internal MMC authentication', () => {
  let app: NestNodeApplication;
  const email = `auth-${Date.now()}@example.test`;
  const password = 'A-local-password-2026!';

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
    // The integration database is intentionally reusable between local runs.
    // Remove only this suite's auth buckets so rate-limit assertions stay
    // deterministic without weakening the production policy.
    await app.get(DatabaseService).db.delete(rateLimitBuckets)
      .where(like(rateLimitBuckets.bucketKey, 'auth:%'));
  });

  after(async () => app.close());

  it('registers a client without an external identity provider', async () => {
    const response = await app.inject({ method: 'POST', url: '/v1/auth/register', body: { displayName: 'Local Client', email, password } });
    assert.equal(response.statusCode, 201);
    assert.equal(response.json().email, email);
    assert.equal(response.json().emailVerificationRequired, true);
  });

  it('requires and confirms email ownership before login', async () => {
    const blocked = await app.inject({ method: 'POST', url: '/v1/auth/login', body: { email, password } });
    assert.equal(blocked.statusCode, 403);

    const database = app.get(DatabaseService);
    const events = await database.db.select().from(outboxEvents)
      .where(eq(outboxEvents.eventType, 'AUTH_EMAIL_VERIFICATION_REQUESTED'))
      .orderBy(desc(outboxEvents.createdAt)).limit(1);
    const emailBody = String((events[0]?.payload as Record<string, unknown> | undefined)?.emailBody ?? '');
    const link = emailBody.match(/https?:\/\/[^\s]+/)?.[0];
    assert.ok(link);
    const token = new URL(link).searchParams.get('token');
    assert.ok(token);
    const confirmed = await app.inject({ method: 'POST', url: '/v1/auth/email-verification/confirm', body: { token } });
    assert.equal(confirmed.statusCode, 201);
    assert.equal(confirmed.json().verified, true);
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

  it('exposes active sessions and allows an authenticated user to revoke one', async () => {
    const login = await app.inject({ method: 'POST', url: '/v1/auth/login', body: { email, password } });
    const setCookie = login.headers['set-cookie'];
    const cookieHeader = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    assert.ok(cookieHeader);
    const cookie = cookieHeader.split(';')[0];
    const sessions = await app.inject({ method: 'GET', url: '/v1/me/sessions', headers: { cookie } });
    assert.equal(sessions.statusCode, 200);
    assert.ok(sessions.json().length >= 1);
    const revoked = await app.inject({ method: 'DELETE', url: `/v1/me/sessions/${sessions.json()[0].id}`, headers: { cookie } });
    assert.equal(revoked.statusCode, 200);
    assert.equal(revoked.json().revoked, true);
  });

  it('does not reveal whether a password or account is wrong', async () => {
    const wrong = await app.inject({ method: 'POST', url: '/v1/auth/login', body: { email, password: 'incorrect-password' } });
    const missing = await app.inject({ method: 'POST', url: '/v1/auth/login', body: { email: 'missing@example.test', password: 'incorrect-password' } });
    assert.equal(wrong.statusCode, 401);
    assert.equal(missing.statusCode, 401);
    assert.equal(wrong.json().message, missing.json().message);
  });

  it('resets a password through a single-use expiring email action', async () => {
    const requested = await app.inject({ method: 'POST', url: '/v1/auth/password-reset/request', body: { email } });
    const unknown = await app.inject({ method: 'POST', url: '/v1/auth/password-reset/request', body: { email: 'unknown@example.test' } });
    assert.equal(requested.statusCode, 201);
    assert.deepEqual(requested.json(), unknown.json());

    const database = app.get(DatabaseService);
    const events = await database.db.select().from(outboxEvents)
      .where(eq(outboxEvents.eventType, 'AUTH_PASSWORD_RESET_REQUESTED'))
      .orderBy(desc(outboxEvents.createdAt)).limit(1);
    const emailBody = String((events[0]?.payload as Record<string, unknown> | undefined)?.emailBody ?? '');
    const link = emailBody.match(/https?:\/\/[^\s]+/)?.[0];
    assert.ok(link);
    const token = new URL(link).searchParams.get('token');
    assert.ok(token);
    const nextPassword = 'A-reset-password-2026!';
    const reset = await app.inject({ method: 'POST', url: '/v1/auth/password-reset/confirm', body: { token, password: nextPassword } });
    assert.equal(reset.statusCode, 201);
    assert.equal(reset.json().reset, true);
    const reused = await app.inject({ method: 'POST', url: '/v1/auth/password-reset/confirm', body: { token, password: nextPassword } });
    assert.equal(reused.statusCode, 401);
    const login = await app.inject({ method: 'POST', url: '/v1/auth/login', body: { email, password: nextPassword } });
    assert.equal(login.statusCode, 201);
  });
});
