import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { Database } from '../database/database.js';
import { applicationFiles, applications } from './applications.schema.js';
import type {
  ApplicationFields,
  ApplicationRecord,
  ApplicationStatus,
  ApplicationSummary,
  ListQuery,
  SortField,
} from './applications.types.js';

// Statuses that count as having reached the recruitment process.
const PROCESS_STATUSES: ReadonlySet<ApplicationStatus> = new Set([
  'in_progress',
  'offer',
]);

// A hard cap instead of paging: see ADR 0010.
const LIST_LIMIT = 500;

// The only way a client value reaches ORDER BY is as a key into this map, so nothing
// from the request is ever interpolated into SQL. Enum columns sort in declaration order.
const SORT_COLUMNS: Record<SortField, SQL | PgColumn> = {
  appliedOn: applications.appliedOn,
  company: sql`lower(${applications.company})`,
  position: sql`lower(${applications.position})`,
  status: applications.status,
  engagement: applications.engagement,
  updatedAt: applications.updatedAt,
};

// The phrase is always a bound parameter; escaping only stops the user's own % and _
// from acting as wildcards.
const escapeLike = (phrase: string): string =>
  phrase.replace(/[\\%_]/g, '\\$&');

type Row = typeof applications.$inferSelect;

const toSummary = (row: Row): ApplicationSummary => ({
  id: row.id,
  company: row.company,
  position: row.position,
  appliedOn: row.appliedOn,
  status: row.status,
  engagement: row.engagement,
  updatedAt: row.updatedAt.toISOString(),
});

const toRecord = (row: Row): ApplicationRecord => ({
  ...toSummary(row),
  positionCategory: row.positionCategory,
  salary: row.salary,
  employmentTypes: row.employmentTypes,
  workModes: row.workModes,
  jobUrl: row.jobUrl,
  jobDescription: row.jobDescription,
  notes: row.notes,
  reachedProcessAt: row.reachedProcessAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

const ownedBy = (userId: string, id: string): SQL | undefined =>
  and(eq(applications.id, id), eq(applications.userId, userId));

type Executor = Pick<Database, 'update'>;

// Child rows (history, links, files) call this inside their own transaction, so a change to
// any of them moves the application's "last updated" and a foreign owner is rejected here.
export async function touchApplication(
  executor: Executor,
  userId: string,
  applicationId: string,
): Promise<boolean> {
  const touched = await executor
    .update(applications)
    .set({ updatedAt: sql`now()` })
    .where(ownedBy(userId, applicationId))
    .returning({ id: applications.id });
  return touched.length > 0;
}

function buildListWhere(
  userId: string,
  {
    q,
    status,
    engagement,
    appliedFrom,
    appliedBefore,
  }: Pick<ListQuery, 'q' | 'status' | 'engagement'> & {
    appliedFrom?: string;
    appliedBefore?: string;
  },
): SQL | undefined {
  const phrase = q?.trim();
  const pattern = phrase ? `%${escapeLike(phrase)}%` : undefined;
  return and(
    eq(applications.userId, userId),
    pattern
      ? or(
          ilike(applications.company, pattern),
          ilike(applications.position, pattern),
        )
      : undefined,
    status?.length ? inArray(applications.status, status) : undefined,
    engagement?.length
      ? inArray(applications.engagement, engagement)
      : undefined,
    appliedFrom ? gte(applications.appliedOn, appliedFrom) : undefined,
    appliedBefore ? lt(applications.appliedOn, appliedBefore) : undefined,
  );
}

@Injectable()
export class ApplicationsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async list(
    userId: string,
    {
      sort,
      order,
      ...filters
    }: Omit<ListQuery, 'appliedPeriod'> & {
      appliedFrom?: string;
      appliedBefore?: string;
    },
  ): Promise<ApplicationSummary[]> {
    const direction = order === 'asc' ? asc : desc;
    const rows = await this.db
      .select()
      .from(applications)
      .where(buildListWhere(userId, filters))
      .orderBy(
        direction(SORT_COLUMNS[sort]),
        desc(applications.createdAt),
        asc(applications.id),
      )
      .limit(LIST_LIMIT);
    return rows.map(toSummary);
  }

  async findOne(
    userId: string,
    id: string,
  ): Promise<ApplicationRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(applications)
      .where(ownedBy(userId, id));
    return row && toRecord(row);
  }

  async create(
    userId: string,
    fields: ApplicationFields,
  ): Promise<ApplicationRecord> {
    const reachedProcessAt = PROCESS_STATUSES.has(fields.status)
      ? sql`now()`
      : null;
    const [row] = await this.db
      .insert(applications)
      .values({ ...fields, userId, reachedProcessAt })
      .returning();
    if (!row) throw new Error('Application insert returned no row');
    return toRecord(row);
  }

  async update(
    userId: string,
    id: string,
    fields: Partial<ApplicationFields>,
  ): Promise<ApplicationRecord | undefined> {
    // Preserve the first process-entry timestamp atomically; never clear it on later transitions.
    const reachedProcessAt =
      fields.status && PROCESS_STATUSES.has(fields.status)
        ? sql`COALESCE(${applications.reachedProcessAt}, now())`
        : undefined;
    const [row] = await this.db
      .update(applications)
      .set({
        ...fields,
        ...(reachedProcessAt ? { reachedProcessAt } : {}),
        updatedAt: sql`now()`,
      })
      .where(ownedBy(userId, id))
      .returning();
    return row && toRecord(row);
  }

  // Child rows go with the application (ON DELETE CASCADE); the caller removes the
  // returned files from storage.
  async remove(
    userId: string,
    id: string,
  ): Promise<{ fileKeys: string[] } | undefined> {
    return this.db.transaction(async (tx) => {
      const files = await tx
        .select({ storageKey: applicationFiles.storageKey })
        .from(applicationFiles)
        .where(
          and(
            eq(applicationFiles.applicationId, id),
            eq(applicationFiles.userId, userId),
          ),
        );
      const deleted = await tx
        .delete(applications)
        .where(ownedBy(userId, id))
        .returning({ id: applications.id });
      if (deleted.length === 0) return undefined;
      return { fileKeys: files.map((file) => file.storageKey) };
    });
  }
}
