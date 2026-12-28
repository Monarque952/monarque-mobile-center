import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module.js';
import { InternalAuthService } from '../../modules/security/internal-auth.service.js';

async function main(): Promise<void> {
  const required = ['MMC_BOOTSTRAP_ADMIN_DISPLAY_NAME', 'MMC_BOOTSTRAP_ADMIN_EMAIL', 'MMC_BOOTSTRAP_ADMIN_PASSWORD'] as const;
  const values = required.map((key) => process.env[key]);
  if (values.some((value) => !value)) throw new Error(`${required.join(', ')} are required`);
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const auth = app.get(InternalAuthService);
    const created = await auth.bootstrapInternalSuperAdmin({ displayName: values[0]!, email: values[1]!, password: values[2]! });
    process.stdout.write(`Created internal SUPER_ADMIN account ${created.id}\n`);
  } finally {
    await app.close();
  }
}

void main();
