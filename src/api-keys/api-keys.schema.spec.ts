import { count, eq } from 'drizzle-orm';
import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../database/test-database.testing.js';
import { users } from '../users/users.schema.js';
import { apiKeys } from './api-keys.schema.js';

describe('api keys schema', () => {
  let test: TestDatabase;

  beforeAll(async () => {
    test = await createTestDatabase();
  });

  afterAll(async () => {
    await test.close();
  });

  it('stores a key for a user and cascades on user delete', async () => {
    const userId = await insertTestUser(test.db, 'alice');
    await test.db.insert(apiKeys).values({
      id: 'abcd1234efgh5678',
      userId,
      name: 'Claude Desktop',
      keyHash: 'a'.repeat(64),
    });

    const [row] = await test.db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.id, 'abcd1234efgh5678'));
    expect(row).toMatchObject({
      userId,
      name: 'Claude Desktop',
      lastUsedAt: null,
    });
    expect(row?.createdAt).toBeInstanceOf(Date);

    await test.db.delete(users).where(eq(users.id, userId));
    const [remaining] = await test.db
      .select({ total: count() })
      .from(apiKeys)
      .where(eq(apiKeys.userId, userId));
    expect(remaining?.total).toBe(0);
  });

  it('rejects a key without a hash', async () => {
    const userId = await insertTestUser(test.db, 'bob');
    const withoutHash = {
      id: 'nohash0000000000',
      userId,
      name: 'No hash',
    } as typeof apiKeys.$inferInsert;
    await expect(test.db.insert(apiKeys).values(withoutHash)).rejects.toThrow();
  });
});
