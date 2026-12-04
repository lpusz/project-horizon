import { z } from 'zod';
import { APPLICATION_STATUSES, ENGAGEMENTS } from '../applications.types.js';

const multiEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.enum(values), z.array(z.enum(values)).max(values.length)])
    .transform((value) => [...new Set(Array.isArray(value) ? value : [value])]);

export const timelineQuerySchema = z.strictObject({
  includeFinished: z.stringbool().default(false),
  status: multiEnum(APPLICATION_STATUSES).optional(),
  engagement: multiEnum(ENGAGEMENTS).optional(),
});

export type TimelineQueryInput = z.output<typeof timelineQuerySchema>;
