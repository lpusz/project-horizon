import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, desc, eq } from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import {
  applicationFiles,
  applicationHistoryEntries,
  applicationLinks,
  applications,
} from '../applications.schema.js';
import type {
  ApplicationLink,
  ApplicationRecord,
  HistoryEntry,
} from '../applications.types.js';
import type { SnapshotApplication, SnapshotFile } from './export.types.js';

type ApplicationRow = typeof applications.$inferSelect;
type HistoryRow = typeof applicationHistoryEntries.$inferSelect;
type LinkRow = typeof applicationLinks.$inferSelect;
type FileRow = typeof applicationFiles.$inferSelect;

const toRecord = (row: ApplicationRow): ApplicationRecord => ({
  id: row.id,
  company: row.company,
  position: row.position,
  appliedOn: row.appliedOn,
  status: row.status,
  engagement: row.engagement,
  positionCategory: row.positionCategory,
  salary: row.salary,
  employmentTypes: row.employmentTypes,
  workModes: row.workModes,
  jobUrl: row.jobUrl,
  jobDescription: row.jobDescription,
  notes: row.notes,
  reachedProcessAt: row.reachedProcessAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const toHistory = (row: HistoryRow): HistoryEntry => ({
  id: row.id,
  occurredOn: row.occurredOn,
  content: row.content,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const toLink = (row: LinkRow): ApplicationLink => ({
  id: row.id,
  label: row.label,
  url: row.url,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const toFile = (row: FileRow): SnapshotFile => ({
  id: row.id,
  fileName: row.fileName,
  contentType: row.contentType,
  sizeBytes: row.sizeBytes,
  createdAt: row.createdAt.toISOString(),
  storageKey: row.storageKey,
});

function groupByApplication<T extends { applicationId: string }, U>(
  rows: T[],
  map: (row: T) => U,
): Map<string, U[]> {
  const grouped = new Map<string, U[]>();
  for (const row of rows) {
    const list = grouped.get(row.applicationId);
    if (list) list.push(map(row));
    else grouped.set(row.applicationId, [map(row)]);
  }
  return grouped;
}

@Injectable()
export class ExportRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  // Loads the user's entire recruitment dataset in one transaction without the UI list cap.
  loadUserSnapshot(userId: string): Promise<SnapshotApplication[]> {
    return this.db.transaction(async (tx) => {
      const [appRows, historyRows, linkRows, fileRows] = await Promise.all([
        tx
          .select()
          .from(applications)
          .where(eq(applications.userId, userId))
          .orderBy(
            desc(applications.appliedOn),
            desc(applications.createdAt),
            asc(applications.id),
          ),
        tx
          .select()
          .from(applicationHistoryEntries)
          .where(eq(applicationHistoryEntries.userId, userId))
          .orderBy(
            desc(applicationHistoryEntries.occurredOn),
            desc(applicationHistoryEntries.createdAt),
            asc(applicationHistoryEntries.id),
          ),
        tx
          .select()
          .from(applicationLinks)
          .where(eq(applicationLinks.userId, userId))
          .orderBy(asc(applicationLinks.createdAt), asc(applicationLinks.id)),
        tx
          .select()
          .from(applicationFiles)
          .where(eq(applicationFiles.userId, userId))
          .orderBy(asc(applicationFiles.createdAt), asc(applicationFiles.id)),
      ]);

      const historyByApp = groupByApplication(historyRows, toHistory);
      const linksByApp = groupByApplication(linkRows, toLink);
      const filesByApp = groupByApplication(fileRows, toFile);

      return appRows.map((row) => ({
        ...toRecord(row),
        history: historyByApp.get(row.id) ?? [],
        links: linksByApp.get(row.id) ?? [],
        files: filesByApp.get(row.id) ?? [],
      }));
    });
  }
}
