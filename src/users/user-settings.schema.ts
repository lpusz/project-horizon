import { pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './users.schema.js';

export const userSettings = pgTable('user_settings', {
  id: uuid().primaryKey().defaultRandom().notNull(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  locale: varchar({ length: 10 }).notNull().default('pl'),
  theme: varchar({ length: 20 }).notNull().default('light'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
