import { Inject, Injectable, type NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { RequestMetricsService } from './request-metrics.service.js';

@Injectable()
export class RequestMetricsMiddleware implements NestMiddleware {
  constructor(@Inject(RequestMetricsService) private readonly metrics: RequestMetricsService) {}

  use(request: IncomingMessage, response: ServerResponse, next: () => void): void {
    const startedAt = performance.now();
    const requestId = typeof request.headers['x-request-id'] === 'string' ? request.headers['x-request-id'] : randomUUID();
    response.setHeader('x-request-id', requestId);
    response.once('finish', () => {
      const route = request.url?.split('?')[0] ?? '/';
      const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;
      this.metrics.observe(request.method ?? 'UNKNOWN', route, response.statusCode, durationMs);
      process.stdout.write(`${JSON.stringify({ event: 'http_request', requestId, method: request.method ?? 'UNKNOWN', route, statusCode: response.statusCode, durationMs })}\n`);
    });
    next();
  }
}
