import { Injectable } from '@nestjs/common';
import { TimelineRepository } from './timeline.repository.js';
import type { TimelineQuery, TimelineResponse } from './timeline.types.js';

@Injectable()
export class TimelineService {
  constructor(private readonly repository: TimelineRepository) {}

  getForUser(userId: string, query: TimelineQuery): Promise<TimelineResponse> {
    return this.repository.listForUser(userId, query);
  }
}
