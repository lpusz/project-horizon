import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import {
  applicationHistoryEntries,
  applications,
} from '../applications.schema.js';
import type { ApplicationStatus } from '../applications.types.js';
import type {
  TimelineApplication,
  TimelineHistoryEntry,
  TimelineQuery,
  TimelineResponse,
} from './timeline.types.js';

// Active recruitment pipeline statuses shown by default on the timeline.
const ACTIVE_STATUSES: readonly ApplicationStatus[] = [
  'no_response',
  'in_progress',
  'offer',
];

// Hard cap aligned with ADR 0010.
const TIMELINE_LIMIT = 500;

// Keep timeline payloads compact even when a history entry contains long notes.
const HISTORY_EXCERPT_LIMIT = 240;

const toExcerpt = (content: string): string => {
  const trimmed = content.trim();
  if (trimmed.length <= HISTORY_EXCERPT_LIMIT) return trimmed;
  return `${trimmed.slice(0, HISTORY_EXCERPT_LIMIT - 1).trimEnd()}…`;
};

const buildWhere = (userId: string, query: TimelineQuery) => {
  const statuses =
    query.status && query.status.length > 0
      ? query.status
      : query.includeFinished
        ? undefined
        : [...ACTIVE_STATUSES];

  return and(
    eq(applications.userId, userId),
    statuses ? inArray(applications.status, statuses) : undefined,
    query.engagement && query.engagement.length > 0
      ? inArray(applications.engagement, query.engagement)
      : undefined,
  );
};

@Injectable()
export class TimelineRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async listForUser(
    userId: string,
    query: TimelineQuery,
  ): Promise<TimelineResponse> {
    const where = buildWhere(userId, query);

    const [[countRow], appRows] = await Promise.all([
      this.db
        .select({ total: sql<number>`count(*)::int` })
        .from(applications)
        .where(eq(applications.userId, userId)),
      this.db
        .select({
          id: applications.id,
          company: applications.company,
          position: applications.position,
          appliedOn: applications.appliedOn,
          status: applications.status,
          engagement: applications.engagement,
          reachedProcessAt: applications.reachedProcessAt,
          updatedAt: applications.updatedAt,
        })
        .from(applications)
        .where(where)
        .orderBy(desc(applications.appliedOn), desc(applications.createdAt))
        .limit(TIMELINE_LIMIT),
    ]);

    const totalApplications = countRow?.total ?? 0;
    if (appRows.length === 0) {
      return { items: [], totalApplications };
    }

    const historyByApp = await this.loadHistoryMap(
      userId,
      appRows.map((row) => row.id),
    );

    const items: TimelineApplication[] = appRows.map((row) => ({
      ...row,
      reachedProcessAt: row.reachedProcessAt?.toISOString() ?? null,
      updatedAt: row.updatedAt.toISOString(),
      history: historyByApp.get(row.id) ?? [],
    }));

    return { items, totalApplications };
  }

  private async loadHistoryMap(
    userId: string,
    applicationIds: string[],
  ): Promise<Map<string, TimelineHistoryEntry[]>> {
    const rows = await this.db
      .select({
        id: applicationHistoryEntries.id,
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

    const map = new Map<string, TimelineHistoryEntry[]>();
    for (const row of rows) {
      const list = map.get(row.applicationId) ?? [];
      list.push({
        id: row.id,
        occurredOn: row.occurredOn,
        content: toExcerpt(row.content),
      });
      map.set(row.applicationId, list);
    }
    return map;
  }
}
