import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

// Writes openapi.json without a running database: the pg pool connects lazily.
// The default must be set before app.module is evaluated, because ConfigModule.forRoot()
// validates the environment at import time; static imports would run before this line.
process.env.DATABASE_URL ??= 'postgres://postgres:postgres@localhost:5432/app';

const { AppModule } = await import('./app.module.js');
const { configureApp, createOpenApiDocument } = await import('./app.setup.js');

// Only errors are logged: with `logger: false` a failed bootstrap exits silently.
const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: ['error'],
});
configureApp(app);
writeFileSync(
  'openapi.json',
  `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`,
);
await app.close();
