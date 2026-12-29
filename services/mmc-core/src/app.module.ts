import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './platform/database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { SecurityModule } from './modules/security/security.module.js';
import { ServiceCaseModule } from './modules/service-cases/service-case.module.js';
import { QuoteModule } from './modules/quotes/quote.module.js';
import { MessagingModule } from './modules/messaging/messaging.module.js';
import { OutboxModule } from './modules/outbox/outbox.module.js';
import { WarrantyModule } from './modules/warranty/warranty.module.js';
import { ServiceRequestsModule } from './modules/service-requests/service-requests.module.js';
import { FieldOperationsModule } from './modules/field-operations/field-operations.module.js';
import { OperationsConsoleModule } from './modules/operations-console/operations-console.module.js';
import { validateConfiguration } from './configuration.js';
import { EngagementModule } from './modules/engagement/engagement.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateConfiguration,
    }),
    DatabaseModule,
    HealthModule,
    SecurityModule,
    ServiceCaseModule,
    QuoteModule,
    MessagingModule,
    OutboxModule,
    WarrantyModule,
    ServiceRequestsModule,
    FieldOperationsModule,
    OperationsConsoleModule,
    EngagementModule,
  ],
})
export class AppModule {}
