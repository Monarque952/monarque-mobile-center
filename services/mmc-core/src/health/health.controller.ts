import { Controller, Get, HttpStatus, Inject, Res } from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { DatabaseService } from '../platform/database/database.service.js';
import { RequestMetricsService } from '../platform/observability/request-metrics.service.js';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(RequestMetricsService) private readonly metrics: RequestMetricsService,
  ) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready(@Res({ passthrough: true }) response: ServerResponse) {
    const databaseReady = await this.database.isReady();
    if (!databaseReady) response.statusCode = HttpStatus.SERVICE_UNAVAILABLE;
    return {
      status: databaseReady ? 'ok' : 'not_ready',
      checks: { database: databaseReady ? 'ok' : 'down' },
    };
  }

  @Get('metrics')
  metricsSnapshot(@Res({ passthrough: true }) response: ServerResponse) {
    response.setHeader('content-type', 'text/plain; version=0.0.4');
    return this.metrics.toPrometheus();
  }
}
