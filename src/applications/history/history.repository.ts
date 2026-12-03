import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import { touchApplication } from '../applications.repository.js';
import { applicationHistoryEntries as entries } from '../applications.schema.js';
import type { HistoryEntry } from '../applications.types.js';
import type {
  HistoryEntryInput,
  HistoryEntryPatch,
} from './history.schemas.js';

type Row = typeof entries.$inferSelect;

const toEntry = (row: Row): HistoryEntry => ({
  id: row.id,
  occurredOn: row.occurredOn,
  content: row.content,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const owned = (userId: string, applicationId: string) =>
  and(eq(entries.userId, userId), eq(entries.applicationId, applicationId));

@Injectable()
export class HistoryRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async listFor(
    userId: string,
    applicationId: string,
  ): Promise<HistoryEntry[]> {
    const rows = await this.db
      .select()
      .from(entries)
      .where(owned(userId, applicationId))
      .orderBy(desc(entries.occurredOn), desc(entries.createdAt));
    return rows.map(toEntry);
  }

  create(
    userId: string,
    applicationId: string,
    input: HistoryEntryInput,
  ): Promise<HistoryEntry | undefined> {
    return this.db.transaction(async (tx) => {
      if (!(await touchApplication(tx, userId, applicationId)))
        return undefined;
      const [row] = await tx
        .insert(entries)
        .values({ ...input, applicationId, userId })
        .returning();
      return row && toEntry(row);
    });
  }

  update(
    userId: string,
    applicationId: string,
    entryId: string,
    patch: HistoryEntryPatch,
  ): Promise<HistoryEntry | undefined> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(entries)
        .set({ ...patch, updatedAt: sql`now()` })
        .where(and(eq(entries.id, entryId), owned(userId, applicationId)))
        .returning();
      if (!row) return undefined;
      await touchApplication(tx, userId, applicationId);
      return toEntry(row);
    });
  }

  remove(
    userId: string,
    applicationId: string,
    entryId: string,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const deleted = await tx
        .delete(entries)
        .where(and(eq(entries.id, entryId), owned(userId, applicationId)))
        .returning({ id: entries.id });
      if (deleted.length === 0) return false;
      await touchApplication(tx, userId, applicationId);
      return true;
    });
  }
}
