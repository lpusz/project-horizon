import { z } from 'zod';
import {
  APPLICATION_STATUSES,
  APPLIED_PERIODS,
  EMPLOYMENT_TYPES,
  ENGAGEMENTS,
  FILE_SORT_FIELDS,
  FILE_TYPE_FILTERS,
  POSITION_CATEGORIES,
  SORT_FIELDS,
  WORK_MODES,
} from './applications.types.js';

// Only http(s) links are stored, so a javascript: URL can never reach an href.
export const httpUrl = z.url({ protocol: /^https?$/ }).max(2048);

const requiredText = z.string().trim().min(1).max(200);
// The enum already bounds the values; the cap only limits the size of a malicious payload.
const uniqueList = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .max(10)
    .transform((values) => [...new Set(values)]);

// No defaults here: in Zod 4 a default inside `.partial()` still fires, so a PATCH
// without a field would reset it. Defaults are added for creation only.
const shape = {
  company: requiredText,
  position: requiredText,
  appliedOn: z.iso.date().describe('Date applied, YYYY-MM-DD'),
  status: z
    .enum(APPLICATION_STATUSES)
    .describe(
      'One of: no_response (Brak odpowiedzi), in_progress (W procesie), offer (Oferta), rejected (Odrzucono), closed (Zamknięty)',
    ),
  engagement: z
    .enum(ENGAGEMENTS)
    .describe('Your interest level, one of: low, medium, high'),
  positionCategory: z
    .enum(POSITION_CATEGORIES)
    .nullable()
    .describe('One of: employee, manager; or null'),
  salary: z.number().int().min(0).max(100_000_000).nullable(),
  employmentTypes: uniqueList(z.enum(EMPLOYMENT_TYPES)).describe(
    'List of: uop, b2b',
  ),
  workModes: uniqueList(z.enum(WORK_MODES)).describe(
    'List of: onsite, hybrid, remote',
  ),
  jobUrl: httpUrl.nullable(),
  jobDescription: z.string().max(50_000),
  notes: z.string().max(50_000),
};

export const createApplicationSchema = z.strictObject({
  ...shape,
  status: shape.status
    .default('no_response')
    .describe(`${shape.status.description} (default no_response)`),
  engagement: shape.engagement
    .default('medium')
    .describe(`${shape.engagement.description} (default medium)`),
  positionCategory: shape.positionCategory.default(null),
  salary: shape.salary.default(null),
  employmentTypes: shape.employmentTypes.default([]),
  workModes: shape.workModes.default([]),
  jobUrl: shape.jobUrl.default(null),
  jobDescription: shape.jobDescription.default(''),
  notes: shape.notes.default(''),
});
export type CreateApplicationBody = z.output<typeof createApplicationSchema>;

export const updateApplicationSchema = z
  .strictObject(shape)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
export type UpdateApplicationBody = z.output<typeof updateApplicationSchema>;

// Express parses ?status=a as a string and ?status=a&status=b as string[]; MCP sends string[].
const multiEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.enum(values), z.array(z.enum(values)).max(values.length)])
    .transform((value) => [...new Set(Array.isArray(value) ? value : [value])]);

export const listQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(SORT_FIELDS).default('appliedOn'),
  order: z.enum(['asc', 'desc']).default('desc'),
  status: multiEnum(APPLICATION_STATUSES).optional(),
  engagement: multiEnum(ENGAGEMENTS).optional(),
  appliedPeriod: z.enum(APPLIED_PERIODS).default('all'),
});
export type ListApplicationsQuery = z.output<typeof listQuerySchema>;

export const idParam = z.uuid();

export const fileQuerySchema = z.strictObject({
  disposition: z.enum(['attachment', 'inline']).default('attachment'),
});
export type FileQuery = z.output<typeof fileQuerySchema>;

export const listUserFilesQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  type: multiEnum(FILE_TYPE_FILTERS).optional(),
  sort: z.enum(FILE_SORT_FIELDS).default('uploadedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});
export type ListUserFilesQuery = z.output<typeof listUserFilesQuerySchema>;
