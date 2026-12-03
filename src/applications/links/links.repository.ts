import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import { touchApplication } from '../applications.repository.js';
import { applicationLinks as links } from '../applications.schema.js';
import type { ApplicationLink } from '../applications.types.js';
import type { LinkInput, LinkPatch } from './links.schemas.js';

type Row = typeof links.$inferSelect;

const toLink = (row: Row): ApplicationLink => ({
  id: row.id,
  label: row.label,
  url: row.url,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const owned = (userId: string, applicationId: string) =>
  and(eq(links.userId, userId), eq(links.applicationId, applicationId));

@Injectable()
export class LinksRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async listFor(
    userId: string,
    applicationId: string,
  ): Promise<ApplicationLink[]> {
    const rows = await this.db
      .select()
      .from(links)
      .where(owned(userId, applicationId))
      .orderBy(asc(links.createdAt), asc(links.id));
    return rows.map(toLink);
  }

  create(
    userId: string,
    applicationId: string,
    input: LinkInput,
  ): Promise<ApplicationLink | undefined> {
    return this.db.transaction(async (tx) => {
      if (!(await touchApplication(tx, userId, applicationId)))
        return undefined;
      const [row] = await tx
        .insert(links)
        .values({ ...input, applicationId, userId })
        .returning();
      return row && toLink(row);
    });
  }

  update(
    userId: string,
    applicationId: string,
    linkId: string,
    patch: LinkPatch,
  ): Promise<ApplicationLink | undefined> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(links)
        .set({ ...patch, updatedAt: sql`now()` })
        .where(and(eq(links.id, linkId), owned(userId, applicationId)))
        .returning();
      if (!row) return undefined;
      await touchApplication(tx, userId, applicationId);
      return toLink(row);
    });
  }

  remove(
    userId: string,
    applicationId: string,
    linkId: string,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const deleted = await tx
        .delete(links)
        .where(and(eq(links.id, linkId), owned(userId, applicationId)))
        .returning({ id: links.id });
      if (deleted.length === 0) return false;
      await touchApplication(tx, userId, applicationId);
      return true;
    });
  }
}
