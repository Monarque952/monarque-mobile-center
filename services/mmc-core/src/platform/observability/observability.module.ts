import { MiddlewareConsumer, Module, RequestMethod } from '@nestjs/common';
import { RequestMetricsMiddleware } from './request-metrics.middleware.js';
import { RequestMetricsService } from './request-metrics.service.js';
import { SecurityHeadersMiddleware } from './security-headers.middleware.js';

@Module({ providers: [RequestMetricsService, RequestMetricsMiddleware, SecurityHeadersMiddleware], exports: [RequestMetricsService] })
export class ObservabilityModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(SecurityHeadersMiddleware, RequestMetricsMiddleware).forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
