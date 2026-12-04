import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StatsService } from './stats.service.js';
import type { ApplicationStats } from './stats.types.js';

@ApiTags('applications')
@Controller('applications/stats')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get()
  get(@CurrentUser('id') userId: string): Promise<ApplicationStats> {
    return this.stats.getForUser(userId);
  }
}
