import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import { touchApplication } from '../applications.repository.js';
import {
  applicationFiles as files,
  applications,
} from '../applications.schema.js';
import type {
  ApplicationFile,
  FileTypeFilter,
  UserApplicationFile,
  UserFilesQuery,
  UserFilesResponse,
} from '../applications.types.js';

// Hard cap aligned with ADR 0010.
const USER_FILES_LIMIT = 500;

const FILE_TYPE_MIMES: Record<FileTypeFilter, readonly string[]> = {
  pdf: ['application/pdf'],
  image: ['image/png', 'image/jpeg', 'image/webp'],
  document: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.oasis.opendocument.text',
  ],
};

// The phrase is always a bound parameter; escaping stops user % and _ from acting as wildcards.
const escapeLike = (phrase: string): string =>
  phrase.replace(/[\\%_]/g, '\\$&');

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

function buildUserFilesWhere(
  userId: string,
  query: UserFilesQuery,
): SQL | undefined {
  const phrase = query.q?.trim();
  const pattern = phrase ? `%${escapeLike(phrase)}%` : undefined;
  const allowedMimes = query.type?.length
    ? query.type.flatMap((t) => FILE_TYPE_MIMES[t])
    : undefined;
  return and(
    eq(files.userId, userId),
    eq(applications.userId, userId),
    allowedMimes ? inArray(files.contentType, allowedMimes) : undefined,
    pattern
      ? or(
          ilike(files.fileName, pattern),
          ilike(applications.company, pattern),
          ilike(applications.position, pattern),
        )
      : undefined,
  );
}

const USER_FILE_COLUMNS = {
  id: files.id,
  fileName: files.fileName,
  contentType: files.contentType,
  sizeBytes: files.sizeBytes,
  createdAt: files.createdAt,
  applicationId: files.applicationId,
  company: applications.company,
  position: applications.position,
  appliedOn: applications.appliedOn,
  applicationStatus: applications.status,
};

const toUserFile = (row: {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: Date;
  applicationId: string;
  company: string;
  position: string;
  appliedOn: string;
  applicationStatus: UserApplicationFile['applicationStatus'];
}): UserApplicationFile => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
});

@Injectable()
export class FilesRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async listForUser(
    userId: string,
    query: UserFilesQuery,
  ): Promise<UserFilesResponse> {
    const direction = query.order === 'asc' ? asc : desc;
    const orderBy =
      query.sort === 'appliedOn'
        ? [
            direction(applications.appliedOn),
            direction(files.createdAt),
            direction(files.id),
          ]
        : [direction(files.createdAt), direction(files.id)];

    const [[countRow], rows] = await Promise.all([
      this.db
        .select({ total: sql<number>`count(*)::int` })
        .from(files)
        .where(eq(files.userId, userId)),
      this.db
        .select(USER_FILE_COLUMNS)
        .from(files)
        .innerJoin(
          applications,
          and(
            eq(applications.id, files.applicationId),
            eq(applications.userId, userId),
          ),
        )
        .where(buildUserFilesWhere(userId, query))
        .orderBy(...orderBy)
        .limit(USER_FILES_LIMIT),
    ]);

    return { items: rows.map(toUserFile), totalCount: countRow?.total ?? 0 };
  }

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
