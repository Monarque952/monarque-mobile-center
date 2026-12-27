import { Module } from '@nestjs/common';
import { DatabaseModule } from '../platform/database/database.module.js';
import { HealthController } from './health.controller.js';
import { ObservabilityModule } from '../platform/observability/observability.module.js';

@Module({ imports: [DatabaseModule, ObservabilityModule], controllers: [HealthController] })
export class HealthModule {}
