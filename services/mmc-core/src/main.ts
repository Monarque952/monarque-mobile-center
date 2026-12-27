import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter());
  app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',').map((origin) => origin.trim()).filter(Boolean) ?? false, credentials: false });
  app.useBodyParser('json', { limit: process.env.HTTP_JSON_BODY_LIMIT ?? '1mb' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();

  const openApiEnabled = process.env.OPENAPI_ENABLED !== 'false';
  if (openApiEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('MMC Core API').setDescription('Versioned Full API services-first contract').setVersion('1.0.0').addBearerAuth().build(),
    );
    SwaggerModule.setup('openapi', app, document, { ui: false, raw: ['json'], jsonDocumentUrl: 'openapi.json' });
  }

  const server = await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
  server.requestTimeout = Number(process.env.HTTP_REQUEST_TIMEOUT_MS ?? 30000);
  server.headersTimeout = Number(process.env.HTTP_HEADERS_TIMEOUT_MS ?? 35000);
}

void bootstrap();
