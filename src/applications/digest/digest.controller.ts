import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ApiKeyRoute } from '../../auth/api-key.provider.js';
import { digestQuerySchema, type DigestQueryInput } from './digest.schemas.js';
import { DigestService } from './digest.service.js';
import type { DigestResponse } from './digest.types.js';

@ApiTags('applications')
@Controller('applications/digest')
export class DigestController {
  constructor(private readonly digest: DigestService) {}

  @Get()
  @ApiKeyRoute()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  get(
    @CurrentUser('id') userId: string,
    @Query({ schema: digestQuerySchema }) query: DigestQueryInput,
  ): Promise<DigestResponse> {
    return this.digest.getForUser(userId, query);
  }
}
