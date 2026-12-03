import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid().primaryKey().defaultRandom().notNull(),
    username: varchar({ length: 64 }).notNull().unique(),
    email: varchar({ length: 255 }).notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    isInitialized: boolean('is_initialized').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Case-insensitive uniqueness: identifiers are stored lowercase, the database enforces it.
    check(
      'users_username_lowercase',
      sql`${table.username} = lower(${table.username})`,
    ),
    check('users_email_lowercase', sql`${table.email} = lower(${table.email})`),
  ],
);
