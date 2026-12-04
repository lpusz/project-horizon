import { Injectable, Module, type ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Env } from '../config/env.config.js';

// Global guards also run on each MCP tool call, where the tool's arguments stand in for the
// request: no IP, so every user would share one bucket. The POST /api/mcp carrying the call
// has already been counted per client.
@Injectable()
export class HttpThrottlerGuard extends ThrottlerGuard {
  protected override shouldSkip(context: ExecutionContext): Promise<boolean> {
    return Promise.resolve(context.getType() !== 'http');
  }
}

// Registered as HttpThrottlerGuard + useExisting so tests can override it. When authentication is
// added, import this module after AuthenticationModule so per-user trackers see request.user.
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        throttlers: [
          {
            ttl: config.get('THROTTLE_TTL_MS', { infer: true }),
            limit: config.get('THROTTLE_LIMIT', { infer: true }),
          },
        ],
      }),
    }),
  ],
  providers: [
    HttpThrottlerGuard,
    { provide: APP_GUARD, useExisting: HttpThrottlerGuard },
  ],
})
export class RateLimitModule {}
