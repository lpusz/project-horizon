import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from '../users/users.schema.js';
import {
  APPLICATION_STATUSES,
  ENGAGEMENTS,
  EMPLOYMENT_TYPES,
  POSITION_CATEGORIES,
  WORK_MODES,
} from './applications.types.js';

export const applicationStatus = pgEnum(
  'application_status',
  APPLICATION_STATUSES,
);
export const applicationEngagement = pgEnum(
  'application_engagement',
  ENGAGEMENTS,
);
export const positionCategory = pgEnum(
  'position_category',
  POSITION_CATEGORIES,
);
export const employmentType = pgEnum('employment_type', EMPLOYMENT_TYPES);
export const workMode = pgEnum('work_mode', WORK_MODES);

const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

export const applications = pgTable(
  'applications',
  {
    id: uuid().primaryKey().defaultRandom().notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    company: varchar({ length: 200 }).notNull(),
    position: varchar({ length: 200 }).notNull(),
    appliedOn: date('applied_on', { mode: 'string' }).notNull(),
    status: applicationStatus().notNull().default('no_response'),
    engagement: applicationEngagement().notNull().default('medium'),
    positionCategory: positionCategory('position_category'),
    salary: integer(),
    employmentTypes: employmentType('employment_types')
      .array()
      .notNull()
      .default(sql`'{}'`),
    workModes: workMode('work_modes')
      .array()
      .notNull()
      .default(sql`'{}'`),
    jobUrl: varchar('job_url', { length: 2048 }),
    jobDescription: text('job_description').notNull().default(''),
    notes: text().notNull().default(''),
    // Monotonic milestone: set the first time status becomes in_progress or offer, never cleared.
    reachedProcessAt: timestamp('reached_process_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // Target of the composite foreign keys below: a child row can only point at an
    // application owned by the same user.
    unique('applications_id_user_id_unique').on(table.id, table.userId),
    check('applications_salary_non_negative', sql`${table.salary} >= 0`),
    index('applications_user_id_applied_on_idx').on(
      table.userId,
      table.appliedOn,
    ),
    index('applications_user_id_updated_at_idx').on(
      table.userId,
      table.updatedAt,
    ),
  ],
);

export const applicationHistoryEntries = pgTable(
  'application_history_entries',
  {
    id: uuid().primaryKey().defaultRandom().notNull(),
    applicationId: uuid('application_id').notNull(),
    userId: uuid('user_id').notNull(),
    occurredOn: date('occurred_on', { mode: 'string' }).notNull(),
    content: text().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      name: 'application_history_entries_application_owner_fk',
      columns: [table.applicationId, table.userId],
      foreignColumns: [applications.id, applications.userId],
    }).onDelete('cascade'),
    index('application_history_entries_application_idx').on(
      table.applicationId,
      table.userId,
    ),
  ],
);

export const applicationLinks = pgTable(
  'application_links',
  {
    id: uuid().primaryKey().defaultRandom().notNull(),
    applicationId: uuid('application_id').notNull(),
    userId: uuid('user_id').notNull(),
    label: varchar({ length: 200 }).notNull(),
    url: varchar({ length: 2048 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      name: 'application_links_application_owner_fk',
      columns: [table.applicationId, table.userId],
      foreignColumns: [applications.id, applications.userId],
    }).onDelete('cascade'),
    index('application_links_application_idx').on(
      table.applicationId,
      table.userId,
    ),
  ],
);

export const applicationFiles = pgTable(
  'application_files',
  {
    id: uuid().primaryKey().defaultRandom().notNull(),
    applicationId: uuid('application_id').notNull(),
    userId: uuid('user_id').notNull(),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    contentType: varchar('content_type', { length: 127 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    // Random key on disk; the user-supplied name only ever lives in the database.
    storageKey: varchar('storage_key', { length: 64 }).notNull().unique(),
    createdAt: createdAt(),
  },
  (table) => [
    foreignKey({
      name: 'application_files_application_owner_fk',
      columns: [table.applicationId, table.userId],
      foreignColumns: [applications.id, applications.userId],
    }).onDelete('cascade'),
    index('application_files_application_idx').on(
      table.applicationId,
      table.userId,
    ),
  ],
);
