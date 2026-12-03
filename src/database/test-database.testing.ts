import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { users } from '../users/users.schema.js';
import type { Database } from './database.js';

export type TestDatabase = { db: Database; close: () => Promise<void> };

// Real migrations on an in-process Postgres, so repository tests exercise the actual SQL.
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  const pglite = drizzle({ client });
  await migrate(pglite, { migrationsFolder: './drizzle' });
  return {
    // Same dialect and query builder as node-postgres, only the driver differs.
    db: pglite as unknown as Database,
    close: () => client.close(),
  };
}

export async function insertTestUser(
  db: Database,
  username: string,
): Promise<string> {
  const [row] = await db
    .insert(users)
    .values({
      username,
      email: `${username}@example.com`,
      passwordHash: 'not-a-real-hash',
    })
    .returning({ id: users.id });
  if (!row) throw new Error('Test user was not inserted');
  return row.id;
}
