import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';

describe('health API integration', () => {
  let app: NestNodeApplication;

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
  });

  after(async () => app.close());

  it('reports PostgreSQL readiness', async () => {
    const response = await app.inject({ method: 'GET', url: '/health/ready' });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { status: 'ok', checks: { database: 'ok' } });
  });
});

