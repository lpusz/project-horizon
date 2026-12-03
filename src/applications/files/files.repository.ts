import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import { touchApplication } from '../applications.repository.js';
import { applicationFiles as files } from '../applications.schema.js';
import type { ApplicationFile } from '../applications.types.js';

type Row = typeof files.$inferSelect;

export type NewFile = Pick<
  Row,
  'fileName' | 'contentType' | 'sizeBytes' | 'storageKey'
>;
export type StoredFile = ApplicationFile & { storageKey: string };

const toFile = (row: Row): ApplicationFile => ({
  id: row.id,
  fileName: row.fileName,
  contentType: row.contentType,
  sizeBytes: row.sizeBytes,
  createdAt: row.createdAt.toISOString(),
});

const owned = (userId: string, applicationId: string) =>
  and(eq(files.userId, userId), eq(files.applicationId, applicationId));

@Injectable()
export class FilesRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async listFor(
    userId: string,
    applicationId: string,
  ): Promise<ApplicationFile[]> {
    const rows = await this.db
      .select()
      .from(files)
      .where(owned(userId, applicationId))
      .orderBy(asc(files.createdAt), asc(files.id));
    return rows.map(toFile);
  }

  create(
    userId: string,
    applicationId: string,
    meta: NewFile,
  ): Promise<ApplicationFile | undefined> {
    return this.db.transaction(async (tx) => {
      if (!(await touchApplication(tx, userId, applicationId)))
        return undefined;
      const [row] = await tx
        .insert(files)
        .values({ ...meta, applicationId, userId })
        .returning();
      return row && toFile(row);
    });
  }

  async findOne(
    userId: string,
    applicationId: string,
    fileId: string,
  ): Promise<StoredFile | undefined> {
    const [row] = await this.db
      .select()
      .from(files)
      .where(and(eq(files.id, fileId), owned(userId, applicationId)));
    return row && { ...toFile(row), storageKey: row.storageKey };
  }

  // Resolves to the storage key so the caller can delete the stored object.
  remove(
    userId: string,
    applicationId: string,
    fileId: string,
  ): Promise<string | undefined> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .delete(files)
        .where(and(eq(files.id, fileId), owned(userId, applicationId)))
        .returning({ storageKey: files.storageKey });
      if (!row) return undefined;
      await touchApplication(tx, userId, applicationId);
      return row.storageKey;
    });
  }
}
