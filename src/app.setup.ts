import type { IncomingMessage } from 'node:http';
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
  // Must come first: the parser below skips a body that is already parsed. An agent sends a
  // 10 MB attachment as base64 (about 13.4 MB), so only /api/mcp gets the larger limit, and
  // only with a Bearer token: an unauthenticated caller must not make the server parse 16 MB.
  app.useBodyParser('json', { limit: '16mb', type: isMcpJsonRequest });
  // Two Markdown fields of up to 50 000 characters each outgrow Express's 100 kB default.
  app.useBodyParser('json', { limit: '512kb' });
  app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
}

const BEARER_API_KEY = /^Bearer hrz_/;

function isMcpJsonRequest(req: IncomingMessage): boolean {
  // Express routes /api/mcp/ to the same controller, so the trailing slash must match too.
  const path = req.url?.split('?')[0]?.replace(/\/$/, '');
  const type = req.headers['content-type'] ?? '';
  const authorization = req.headers.authorization ?? '';
  return (
    path === '/api/mcp' &&
    /^application\/json\b/i.test(type) &&
    BEARER_API_KEY.test(authorization)
  );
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
