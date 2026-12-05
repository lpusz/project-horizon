import { Injectable } from '@nestjs/common';
import { buildDigestResponse, computeWindowBounds } from './digest-builder.js';
import { DigestRepository } from './digest.repository.js';
import type { DigestQuery, DigestResponse } from './digest.types.js';

@Injectable()
export class DigestService {
  constructor(private readonly repository: DigestRepository) {}

  async getForUser(
    userId: string,
    query: DigestQuery,
    now = new Date(),
  ): Promise<DigestResponse> {
    const bounds = computeWindowBounds(now, query.days);
    const data = await this.repository.loadForUser(userId, {
      fromDate: bounds.fromDate,
      toDate: bounds.toDate,
      fromTimestamp: bounds.fromTimestamp,
      toExclusiveTimestamp: bounds.toExclusiveTimestamp,
    });
    return buildDigestResponse(data, bounds, query);
  }
}
