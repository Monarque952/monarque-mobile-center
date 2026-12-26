import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './platform/database/database.module.js';
import { HealthModule } from './health/health.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: (config: Record<string, unknown>) => {
        if (!config.DATABASE_URL) throw new Error('DATABASE_URL is required');
        return config;
      },
    }),
    DatabaseModule,
    HealthModule,
  ],
})
export class AppModule {}

