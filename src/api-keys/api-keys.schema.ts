import { index, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from '../users/users.schema.js';

// Only the hash is stored. The key carries 256 bits of randomness, so a fast SHA-256 is
// enough: there is nothing to brute-force, unlike a password.
export const apiKeys = pgTable(
  'api_keys',
  {
    // Public part of the key, safe to show and to look the row up by.
    id: varchar({ length: 16 }).primaryKey().notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar({ length: 100 }).notNull(),
    keyHash: varchar('key_hash', { length: 64 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  },
  (table) => [index('api_keys_user_id_idx').on(table.userId)],
);
