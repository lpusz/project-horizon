import type { MfaState } from '@nestjs/authentication';
import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from '../users/users.schema.js';

// `id` is the SHA-256 of the cookie token: a leaked table cannot be replayed as cookies.
export const sessions = pgTable(
  'sessions',
  {
    id: text().primaryKey().notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    // Only set while a second factor is pending; the module has no MFA configured yet.
    mfa: varchar({ length: 16 }).$type<MfaState>(),
    metadata: jsonb().$type<Record<string, unknown>>(),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);
