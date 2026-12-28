import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConfigService } from '@nestjs/config';
import { AuthRateLimitGuard } from '../src/modules/security/auth-rate-limit.guard.js';

const context = (request: Record<string, unknown>, response: Record<string, unknown>) => ({
  switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
}) as never;

describe('authentication rate-limit guard', () => {
  it('emits rate-limit headers for the IP and hashed email dimensions', async () => {
    const consumed: string[] = [];
    const limits = { consume: async (key: string) => { consumed.push(key); return { allowed: true, limit: 5, remaining: 4, retryAfterSeconds: 900 }; } };
    const response = { setHeader: () => undefined };
    const guard = new AuthRateLimitGuard(limits as never, new ConfigService({ MMC_TRUST_PROXY: 'false' }));

    assert.equal(await guard.canActivate(context({ url: '/v1/auth/password-reset/request', body: { email: ' Client@Example.test ' }, socket: { remoteAddress: '127.0.0.1' }, headers: {} }, response)), true);
    assert.equal(consumed.length, 2);
    assert.match(consumed[0] ?? '', /auth:\/v1\/auth\/password-reset\/request:ip:127\.0\.0\.1/);
    assert.match(consumed[1] ?? '', /auth:\/v1\/auth\/password-reset\/request:email:[a-f0-9]{64}/);
  });

  it('rejects a bucket that exceeded its policy', async () => {
    const limits = { consume: async () => ({ allowed: false, limit: 5, remaining: 0, retryAfterSeconds: 900 }) };
    const headers: Record<string, string> = {};
    const response = { setHeader: (name: string, value: string) => { headers[name] = value; } };
    const guard = new AuthRateLimitGuard(limits as never, new ConfigService({ MMC_TRUST_PROXY: 'false' }));

    await assert.rejects(
      () => guard.canActivate(context({ url: '/v1/auth/login', body: {}, socket: { remoteAddress: '127.0.0.1' }, headers: {} }, response)),
      /Too many requests/,
    );
    assert.equal(headers['Retry-After'], '900');
  });
});
