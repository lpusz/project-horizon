import {
  Authenticate,
  CurrentUser,
  SessionCookieProvider,
} from '@nestjs/authentication';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  apiKeyIdParam,
  createApiKeySchema,
  type CreateApiKeyBody,
} from './api-keys.schemas.js';
import { ApiKeysService } from './api-keys.service.js';
import type { ApiKeySummary } from './api-keys.types.js';

// Only a signed-in person manages keys: an agent holding a key must not mint or revoke others.
@ApiTags('api-keys')
@Controller('api-keys')
@Authenticate({ providers: [SessionCookieProvider] })
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  @Get()
  async list(
    @CurrentUser('id') userId: string,
  ): Promise<{ items: ApiKeySummary[] }> {
    return { items: await this.apiKeys.list(userId) };
  }

  // The whole key appears in this one response only; no cache may keep it.
  @Post()
  @Header('Cache-Control', 'no-store')
  create(
    @CurrentUser('id') userId: string,
    @Body({ schema: createApiKeySchema }) body: CreateApiKeyBody,
  ): Promise<{ key: string; apiKey: ApiKeySummary }> {
    return this.apiKeys.create(userId, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  revoke(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: apiKeyIdParam }) id: string,
  ): Promise<void> {
    return this.apiKeys.revoke(userId, id);
  }
}
