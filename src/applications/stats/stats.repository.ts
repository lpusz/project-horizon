import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import { applications } from '../applications.schema.js';
import type { RawStatsCounts, StatsDateCutoffs } from './stats.types.js';

const ZERO_COUNTS: RawStatsCounts = {
  total: 0,
  statusNoResponse: 0,
  statusInProgress: 0,
  statusOffer: 0,
  statusRejected: 0,
  statusClosed: 0,
  last7Days: 0,
  last30Days: 0,
  noResponseOver14Days: 0,
  categoryManager: 0,
  categoryEmployee: 0,
  categoryUnspecified: 0,
  reachedProcess: 0,
  engagementHighTotal: 0,
  engagementHighReached: 0,
  engagementMediumTotal: 0,
  engagementMediumReached: 0,
  engagementLowTotal: 0,
  engagementLowReached: 0,
};

@Injectable()
export class StatsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async aggregateForUser(
    userId: string,
    cutoffs: StatsDateCutoffs,
  ): Promise<RawStatsCounts> {
    const [row] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        statusNoResponse: sql<number>`count(*) filter (where ${applications.status} = 'no_response')::int`,
        statusInProgress: sql<number>`count(*) filter (where ${applications.status} = 'in_progress')::int`,
        statusOffer: sql<number>`count(*) filter (where ${applications.status} = 'offer')::int`,
        statusRejected: sql<number>`count(*) filter (where ${applications.status} = 'rejected')::int`,
        statusClosed: sql<number>`count(*) filter (where ${applications.status} = 'closed')::int`,
        last7Days: sql<number>`count(*) filter (where ${applications.appliedOn} >= ${cutoffs.since7Days})::int`,
        last30Days: sql<number>`count(*) filter (where ${applications.appliedOn} >= ${cutoffs.since30Days})::int`,
        noResponseOver14Days: sql<number>`count(*) filter (where ${applications.status} = 'no_response' and ${applications.appliedOn} < ${cutoffs.staleBefore14Days})::int`,
        categoryManager: sql<number>`count(*) filter (where ${applications.positionCategory} = 'manager')::int`,
        categoryEmployee: sql<number>`count(*) filter (where ${applications.positionCategory} = 'employee')::int`,
        categoryUnspecified: sql<number>`count(*) filter (where ${applications.positionCategory} is null)::int`,
        reachedProcess: sql<number>`count(*) filter (where ${applications.reachedProcessAt} is not null)::int`,
        engagementHighTotal: sql<number>`count(*) filter (where ${applications.engagement} = 'high')::int`,
        engagementHighReached: sql<number>`count(*) filter (where ${applications.engagement} = 'high' and ${applications.reachedProcessAt} is not null)::int`,
        engagementMediumTotal: sql<number>`count(*) filter (where ${applications.engagement} = 'medium')::int`,
        engagementMediumReached: sql<number>`count(*) filter (where ${applications.engagement} = 'medium' and ${applications.reachedProcessAt} is not null)::int`,
        engagementLowTotal: sql<number>`count(*) filter (where ${applications.engagement} = 'low')::int`,
        engagementLowReached: sql<number>`count(*) filter (where ${applications.engagement} = 'low' and ${applications.reachedProcessAt} is not null)::int`,
      })
      .from(applications)
      .where(eq(applications.userId, userId));

    return row ?? ZERO_COUNTS;
  }
}
