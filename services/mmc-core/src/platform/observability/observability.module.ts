import { MiddlewareConsumer, Module, RequestMethod } from '@nestjs/common';
import { RequestMetricsMiddleware } from './request-metrics.middleware.js';
import { RequestMetricsService } from './request-metrics.service.js';

@Module({ providers: [RequestMetricsService, RequestMetricsMiddleware], exports: [RequestMetricsService] })
export class ObservabilityModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestMetricsMiddleware).forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
