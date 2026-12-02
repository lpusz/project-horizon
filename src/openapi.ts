import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp, createOpenApiDocument } from './app.setup.js';

// Writes openapi.json without a running database: the pg pool connects lazily.
process.env.DATABASE_URL ??= 'postgres://postgres:postgres@localhost:5432/app';

const app = await NestFactory.create(AppModule, { logger: false });
configureApp(app);
writeFileSync(
  'openapi.json',
  `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`,
);
await app.close();
