import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  timelineQuerySchema,
  type TimelineQueryInput,
} from './timeline.schemas.js';
import { TimelineService } from './timeline.service.js';
import type { TimelineResponse } from './timeline.types.js';

@ApiTags('applications')
@Controller('applications/timeline')
export class TimelineController {
  constructor(private readonly timeline: TimelineService) {}

  @Get()
  get(
    @CurrentUser('id') userId: string,
    @Query({ schema: timelineQuerySchema }) query: TimelineQueryInput,
  ): Promise<TimelineResponse> {
    return this.timeline.getForUser(userId, query);
  }
}
