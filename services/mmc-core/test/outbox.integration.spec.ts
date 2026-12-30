import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import { OutboxService } from '../src/modules/outbox/outbox.service.js';
import { OutboxWorker } from '../src/modules/outbox/outbox.worker.js';
import { DatabaseService } from '../src/platform/database/database.service.js';
import { notifications, outboxEvents } from '../src/platform/database/schema.js';
import type { Actor } from '../src/modules/security/security.types.js';

describe('transactional outbox and notifications integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let outbox: OutboxService;
  let worker: OutboxWorker;
  let database: DatabaseService;
  let clientA: Actor;
  let clientB: Actor;
  let currentActor: Actor;

  before(async () => {
    process.env.OUTBOX_MAX_ATTEMPTS = '2';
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
    outbox = app.get(OutboxService);
    worker = app.get(OutboxWorker);
    database = app.get(DatabaseService);
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const create = async (name: string) => {
      await identity.createIdentityLink({ kind: 'CLIENT', issuer: `https://outbox.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles: ['CLIENT'] });
      const actor = await identity.resolveActor(`https://outbox.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor, `actor ${name} should resolve`);
      return actor;
    };
    clientA = await create('Client A');
    clientB = await create('Client B');
  });

  after(async () => app.close());

  it('writes source events and delivers one idempotent in-app notification', async () => {
    const eventId = await outbox.enqueue({
      eventType: 'TEST_NOTIFICATION', aggregateType: 'test', aggregateId: `aggregate-${clientA.id}`, aggregateVersion: 1,
      payload: { recipientAccountId: clientA.id, templateKey: 'test_ready', objectReference: `aggregate-${clientA.id}`, metadata: { synthetic: true } },
    });
    const processed = await worker.processOnce(100);
    assert.ok(processed.claimed >= 1);
    const delivered = await database.db.select({ id: notifications.id }).from(notifications).where(eq(notifications.sourceEventId, eventId));
    assert.equal(delivered.length, 1);
    await worker.processOnce(100);
    const afterRetry = await database.db.select({ id: notifications.id }).from(notifications).where(eq(notifications.sourceEventId, eventId));
    assert.equal(afterRetry.length, 1);

    currentActor = clientA;
    const listed = await app.inject({ method: 'GET', url: '/v1/notifications' });
    assert.equal(listed.statusCode, 200);
    assert.ok(listed.json().some((notification: { id: string; templateKey: string }) => notification.templateKey === 'test_ready'));
    const notificationId = listed.json().find((notification: { id: string; templateKey: string }) => notification.templateKey === 'test_ready').id;
    const read = await app.inject({ method: 'POST', url: `/v1/notifications/${notificationId}/read` });
    assert.equal(read.statusCode, 201);
    currentActor = clientB;
    const foreignRead = await app.inject({ method: 'POST', url: `/v1/notifications/${notificationId}/read` });
    assert.equal(foreignRead.statusCode, 404);
  });

  it('keeps a failing delivery retryable, then moves it to DEAD after the limit', async () => {
    const eventId = await outbox.enqueue({
      eventType: 'TEST_DEAD_LETTER', aggregateType: 'test', aggregateId: `dead-${clientA.id}`, aggregateVersion: 1,
      payload: { recipientAccountId: 'missing-account', templateKey: 'should_fail', objectReference: 'dead-letter' },
    });
    const processUntil = async (expected: string) => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await worker.processOnce(100);
        const current = await database.db.select({ status: outboxEvents.status, attempts: outboxEvents.attempts }).from(outboxEvents).where(eq(outboxEvents.id, eventId));
        if (current[0]?.status === expected) return current[0];
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      throw new Error(`Outbox event ${eventId} did not reach ${expected}`);
    };
    const first = await processUntil('PENDING');
    assert.equal(first.attempts, 1);
    await database.db.update(outboxEvents).set({ availableAt: new Date(Date.now() - 1000) }).where(eq(outboxEvents.id, eventId));
    const status = await processUntil('DEAD');
    assert.deepEqual(status, { status: 'DEAD', attempts: 2 });
  });

  it('emits an outbox event in the same business flow as a service case creation', async () => {
    currentActor = clientA;
    const device = await app.inject({ method: 'POST', url: '/v1/devices', body: { category: 'SMARTPHONE', model: 'Outbox test' } });
    const serviceCase = await app.inject({ method: 'POST', url: '/v1/service-cases', body: { deviceId: device.json().id, caseType: 'REPAIR', title: 'Outbox case', problemDescription: 'Synthetic' } });
    assert.equal(serviceCase.statusCode, 201);
    const events = await database.db.select({ eventType: outboxEvents.eventType }).from(outboxEvents).where(and(eq(outboxEvents.aggregateType, 'service_case'), eq(outboxEvents.aggregateId, serviceCase.json().id)));
    assert.deepEqual(events.map((event) => event.eventType), ['SERVICE_CASE_STATE_CHANGED']);
  });
});
