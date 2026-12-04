import { AuthenticationModule } from '@nestjs/authentication';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiKeysModule } from '../api-keys/api-keys.module.js';
import type { Env } from '../config/env.config.js';
import { UsersModule } from '../users/users.module.js';
import { ApiKeyAuth } from './api-key.provider.js';
import { AuthController } from './auth.controller.js';
import { SessionAuth } from './session.provider.js';
import { DrizzleSessionStore } from './session.store.js';

@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        session: {
          cookie: { secure: config.get('COOKIE_SECURE', { infer: true }) },
        },
      }),
    }),
    UsersModule,
    ApiKeysModule,
  ],
  controllers: [AuthController],
  providers: [DrizzleSessionStore, SessionAuth, ApiKeyAuth],
})
export class AuthModule {}
