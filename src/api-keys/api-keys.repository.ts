import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, isNull, lt, or, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { API_KEY_PREFIX } from './api-key.generator.js';
import { apiKeys } from './api-keys.schema.js';
import type { ApiKeySummary } from './api-keys.types.js';

type Row = typeof apiKeys.$inferSelect;

const toSummary = (row: Row): ApiKeySummary => ({
  id: row.id,
  name: row.name,
  prefix: `${API_KEY_PREFIX}_${row.id.slice(0, 8)}`,
  createdAt: row.createdAt.toISOString(),
  lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
});

@Injectable()
export class ApiKeysRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async list(userId: string): Promise<ApiKeySummary[]> {
    const rows = await this.db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.userId, userId))
      .orderBy(desc(apiKeys.createdAt), desc(apiKeys.id));
    return rows.map(toSummary);
  }

  async count(userId: string): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(apiKeys)
      .where(eq(apiKeys.userId, userId));
    return row?.total ?? 0;
  }

  async create(
    userId: string,
    key: { id: string; name: string; keyHash: string },
  ): Promise<ApiKeySummary> {
    const [row] = await this.db
      .insert(apiKeys)
      .values({ ...key, userId })
      .returning();
    if (!row) throw new Error('API key insert returned no row');
    return toSummary(row);
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(apiKeys)
      .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId)))
      .returning({ id: apiKeys.id });
    return deleted.length > 0;
  }

  // Looked up by id alone on purpose: the key is the credential, and its owner is what
  // this lookup finds out. The caller verifies the hash.
  async findForAuth(
    id: string,
  ): Promise<{ hash: string; userId: string } | undefined> {
    const [row] = await this.db
      .select({ hash: apiKeys.keyHash, userId: apiKeys.userId })
      .from(apiKeys)
      .where(eq(apiKeys.id, id));
    return row;
  }

  // Every tool call passes the guard; without the one-minute window each call would be a write.
  async markUsed(id: string): Promise<void> {
    await this.db
      .update(apiKeys)
      .set({ lastUsedAt: sql`now()` })
      .where(
        and(
          eq(apiKeys.id, id),
          or(
            isNull(apiKeys.lastUsedAt),
            lt(apiKeys.lastUsedAt, sql`now() - interval '1 minute'`),
          ),
        ),
      );
  }
}
