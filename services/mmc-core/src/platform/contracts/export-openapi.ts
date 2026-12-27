import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.DATABASE_URL ??= 'postgresql://mmc:mmc@localhost:5432/mmc';
process.env.OIDC_ISSUER ??= 'https://identity.example.invalid/realms/mmc';
process.env.OIDC_JWKS_URL ??= 'https://identity.example.invalid/realms/mmc/protocol/openid-connect/certs';
process.env.OIDC_AUDIENCE ??= 'mmc-api';
process.env.OPENAPI_ENABLED = 'false';

const { NestFactory } = await import('@nestjs/core');
const { DocumentBuilder, SwaggerModule } = await import('@nestjs/swagger');
const { NodeAdapter } = await import('@nestjs/platform-node');
const { AppModule } = await import('../../app.module.js');

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const output = resolve(repositoryRoot, process.argv[2] ?? 'services/mmc-core/api-contracts/openapi-v1.json');
const app = await NestFactory.create(AppModule, new NodeAdapter(), { logger: false });
try {
  const document = SwaggerModule.createDocument(app, new DocumentBuilder()
    .setTitle('MMC Core API')
    .setDescription('Versioned Full API services-first contract')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build());
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  process.stdout.write(`OpenAPI contract exported to ${output}\n`);
} finally {
  await app.close();
}
