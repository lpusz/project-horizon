import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { configureApp, setupDocs } from './app.setup.js';
import type { Env } from './config/env.config.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  setupDocs(app);
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  // 0.0.0.0 so the port is reachable from outside a container.
  await app.listen(config.get('PORT', { infer: true }), '0.0.0.0');
}
await bootstrap();
