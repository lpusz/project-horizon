import type { INestApplication } from '@nestjs/common';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import type { Env } from './config/env.config.js';

// Shared by main.ts and openapi.ts so the generated contract matches the running app.
export function configureApp(app: NestExpressApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.setGlobalPrefix('api');
  app.use(helmet());
  // Two Markdown fields of up to 50 000 characters each outgrow Express's 100 kB default.
  app.useBodyParser('json', { limit: '512kb' });
  app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
}

export function createOpenApiDocument(app: INestApplication) {
  const options = new DocumentBuilder()
    .setTitle('API')
    .setVersion('1.0')
    .build();
  return SwaggerModule.createDocument(app, options);
}

export function setupDocs(app: INestApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const explicit = config.get('SWAGGER_ENABLED', { infer: true });
  const enabled =
    explicit ?? config.get('NODE_ENV', { infer: true }) !== 'production';
  if (enabled)
    SwaggerModule.setup('docs', app, () => createOpenApiDocument(app), {
      useGlobalPrefix: true,
    });
}
