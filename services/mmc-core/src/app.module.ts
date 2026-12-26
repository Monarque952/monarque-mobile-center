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

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: (config: Record<string, unknown>) => {
        if (!config.DATABASE_URL) throw new Error('DATABASE_URL is required');
        if (!config.OIDC_ISSUER) throw new Error('OIDC_ISSUER is required');
        if (!config.OIDC_JWKS_URL) throw new Error('OIDC_JWKS_URL is required');
        if (!config.OIDC_AUDIENCE) throw new Error('OIDC_AUDIENCE is required');
        return config;
      },
    }),
    DatabaseModule,
    HealthModule,
    SecurityModule,
    ServiceCaseModule,
    QuoteModule,
    MessagingModule,
    OutboxModule,
    WarrantyModule,
  ],
})
export class AppModule {}
