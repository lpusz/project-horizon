import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ApiKeysModule } from './api-keys/api-keys.module.js';
import { ApplicationsModule } from './applications/applications.module.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema } from './config/env.config.js';
import { DatabaseModule } from './database/database.module.js';
import { FileStorageModule } from './storage/storage.module.js';
import { HealthModule } from './health/health.module.js';
import { McpServerModule } from './mcp/mcp.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DatabaseModule,
    FileStorageModule,
    HealthModule,
    UsersModule,
    AuthModule,
    ApplicationsModule,
    ApiKeysModule,
    McpServerModule,
    // Keep last: the rate limiter must run after any authentication module added above.
    RateLimitModule,
  ],
})
export class AppModule {}
