import { z } from 'zod';

export const digestQuerySchema = z.strictObject({
  days: z.coerce.number().int().min(1).max(90).default(7),
  staleAfterDays: z.coerce.number().int().min(7).max(180).default(30),
  includeJobDescriptions: z.stringbool().default(false),
});

export type DigestQueryInput = z.output<typeof digestQuerySchema>;
