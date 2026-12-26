import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module.js';
import { IdentityService } from '../../modules/security/identity.service.js';

async function main(): Promise<void> {
  const required = ['MMC_BOOTSTRAP_ISSUER', 'MMC_BOOTSTRAP_SUBJECT', 'MMC_BOOTSTRAP_DISPLAY_NAME'] as const;
  const values = required.map((key) => process.env[key]);
  if (values.some((value) => !value)) throw new Error(`${required.join(', ')} are required`);
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const identity = app.get(IdentityService);
    const created = await identity.bootstrapSuperAdmin({ issuer: values[0]!, subject: values[1]!, displayName: values[2]! });
    process.stdout.write(`Created SUPER_ADMIN account ${created.id}\n`);
  } finally {
    await app.close();
  }
}

void main();
