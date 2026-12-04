import { localhostAllowedOrigins } from '@modelcontextprotocol/server';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { McpModule } from '@nestjs/mcp';
import { ApiExcludeController } from '@nestjs/swagger';
import { ApiKeyRoute } from '../auth/api-key.provider.js';
import type { Env } from '../config/env.config.js';

const INSTRUCTIONS =
  "Project Horizon: the key owner's job-application tracker (a personal recruitment CRM). " +
  'Applications carry a status history, links and attached files. ' +
  'Nothing can be deleted through this server. All dates are YYYY-MM-DD.';

// The MCP check compares hostnames only (port-agnostic), while CORS_ORIGINS holds full origins.
const originHostname = (origin: string) =>
  URL.canParse(origin) ? new URL(origin).hostname : origin;

// Serves /api/mcp. Its tools live in the features that own the data (e.g. ApplicationsTools).
@Module({
  imports: [
    McpModule.forRootAsync({
      // The endpoint itself is an @ApiKeyRoute(): only an API key opens it, never a session cookie.
      // It is not a REST route, so the OpenAPI contract must not list it.
      decorators: [ApiKeyRoute(), ApiExcludeController()],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        name: 'project-horizon',
        version: '1.0.0',
        instructions: INSTRUCTIONS,
        http: {
          // A self-hosted instance's own web origin must reach it from a browser too, not only localhost.
          allowedOrigins: [
            ...localhostAllowedOrigins(),
            ...config.get('CORS_ORIGINS', { infer: true }).map(originHostname),
          ],
        },
      }),
    }),
  ],
})
export class McpServerModule {}
