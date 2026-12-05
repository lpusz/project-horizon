import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  gte,
  inArray,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import {
  applicationHistoryEntries,
  applicationLinks,
  applications,
} from '../applications.schema.js';
import type { ApplicationStatus } from '../applications.types.js';
import type {
  DigestStatusCounts,
  RawDigestApplication,
  RawDigestData,
  RawDigestHistoryEntry,
  RawDigestLink,
} from './digest.types.js';

const ACTIVE_STATUSES: readonly ApplicationStatus[] = [
  'no_response',
  'in_progress',
  'offer',
];

// Hard cap aligned with ADR 0010 to keep digest payloads bounded.
const DIGEST_LIMIT = 500;

const ZERO_COUNTS: DigestStatusCounts = {
  total: 0,
  no_response: 0,
  in_progress: 0,
  offer: 0,
  rejected: 0,
  closed: 0,
  reachedProcessInWindow: 0,
};

@Injectable()
export class DigestRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async loadForUser(
    userId: string,
    params: {
      fromDate: string;
      toDate: string;
      fromTimestamp: Date;
      toExclusiveTimestamp: Date;
    },
  ): Promise<RawDigestData> {
    const [counts, appRows] = await Promise.all([
      this.aggregateCounts(
        userId,
        params.fromTimestamp,
        params.toExclusiveTimestamp,
      ),
      this.listScopedApplications(userId, params),
    ]);

    if (appRows.length === 0) {
      return { counts, applications: [], history: [], links: [] };
    }

    const applicationIds = appRows.map((row) => row.id);
    const [history, links] = await Promise.all([
      this.listHistory(userId, applicationIds),
      this.listLinks(userId, applicationIds),
    ]);

    return { counts, applications: appRows, history, links };
  }

  private async aggregateCounts(
    userId: string,
    fromTimestamp: Date,
    toExclusiveTimestamp: Date,
  ): Promise<DigestStatusCounts> {
    const [row] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        no_response: sql<number>`count(*) filter (where ${applications.status} = 'no_response')::int`,
        in_progress: sql<number>`count(*) filter (where ${applications.status} = 'in_progress')::int`,
        offer: sql<number>`count(*) filter (where ${applications.status} = 'offer')::int`,
        rejected: sql<number>`count(*) filter (where ${applications.status} = 'rejected')::int`,
        closed: sql<number>`count(*) filter (where ${applications.status} = 'closed')::int`,
        reachedProcessInWindow: sql<number>`count(*) filter (where ${applications.reachedProcessAt} >= ${fromTimestamp} and ${applications.reachedProcessAt} < ${toExclusiveTimestamp})::int`,
      })
      .from(applications)
      .where(eq(applications.userId, userId));

    return row ?? ZERO_COUNTS;
  }

  private listScopedApplications(
    userId: string,
    params: { fromDate: string; toDate: string; fromTimestamp: Date },
  ): Promise<RawDigestApplication[]> {
    const hasWindowHistory = exists(
      this.db
        .select({ one: sql`1` })
        .from(applicationHistoryEntries)
        .where(
          and(
            eq(applicationHistoryEntries.applicationId, applications.id),
            eq(applicationHistoryEntries.userId, userId),
            gte(applicationHistoryEntries.occurredOn, params.fromDate),
            lte(applicationHistoryEntries.occurredOn, params.toDate),
          ),
        ),
    );

    return this.db
      .select({
        id: applications.id,
        company: applications.company,
        position: applications.position,
        appliedOn: applications.appliedOn,
        status: applications.status,
        engagement: applications.engagement,
        positionCategory: applications.positionCategory,
        salary: applications.salary,
        employmentTypes: applications.employmentTypes,
        workModes: applications.workModes,
        jobUrl: applications.jobUrl,
        jobDescription: applications.jobDescription,
        notes: applications.notes,
        reachedProcessAt: applications.reachedProcessAt,
      })
      .from(applications)
      .where(
        and(
          eq(applications.userId, userId),
          or(
            inArray(applications.status, ACTIVE_STATUSES),
            gte(applications.appliedOn, params.fromDate),
            gte(applications.updatedAt, params.fromTimestamp),
            hasWindowHistory,
          ),
        ),
      )
      .orderBy(desc(applications.appliedOn), desc(applications.createdAt))
      .limit(DIGEST_LIMIT);
  }

  private listHistory(
    userId: string,
    applicationIds: string[],
  ): Promise<RawDigestHistoryEntry[]> {
    return this.db
      .select({
        applicationId: applicationHistoryEntries.applicationId,
        occurredOn: applicationHistoryEntries.occurredOn,
        content: applicationHistoryEntries.content,
      })
      .from(applicationHistoryEntries)
      .where(
        and(
          eq(applicationHistoryEntries.userId, userId),
          inArray(applicationHistoryEntries.applicationId, applicationIds),
        ),
      )
      .orderBy(
        asc(applicationHistoryEntries.occurredOn),
        asc(applicationHistoryEntries.createdAt),
      );
  }

  private listLinks(
    userId: string,
    applicationIds: string[],
  ): Promise<RawDigestLink[]> {
    return this.db
      .select({
        applicationId: applicationLinks.applicationId,
        label: applicationLinks.label,
        url: applicationLinks.url,
      })
      .from(applicationLinks)
      .where(
        and(
          eq(applicationLinks.userId, userId),
          inArray(applicationLinks.applicationId, applicationIds),
        ),
      )
      .orderBy(asc(applicationLinks.createdAt));
  }
}
