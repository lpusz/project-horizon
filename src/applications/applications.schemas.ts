import { z } from 'zod';
import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  ENGAGEMENTS,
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
  appliedOn: z.iso.date(),
  status: z.enum(APPLICATION_STATUSES),
  engagement: z.enum(ENGAGEMENTS),
  positionCategory: z.enum(POSITION_CATEGORIES).nullable(),
  salary: z.number().int().min(0).max(100_000_000).nullable(),
  employmentTypes: uniqueList(z.enum(EMPLOYMENT_TYPES)),
  workModes: uniqueList(z.enum(WORK_MODES)),
  jobUrl: httpUrl.nullable(),
  jobDescription: z.string().max(50_000),
  notes: z.string().max(50_000),
};

export const createApplicationSchema = z.strictObject({
  ...shape,
  status: shape.status.default('no_response'),
  engagement: shape.engagement.default('medium'),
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

export const listQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(SORT_FIELDS).default('appliedOn'),
  order: z.enum(['asc', 'desc']).default('desc'),
});
export type ListApplicationsQuery = z.output<typeof listQuerySchema>;

export const idParam = z.uuid();
