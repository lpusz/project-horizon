import { z } from 'zod';

const shape = {
  occurredOn: z.iso.date(),
  content: z.string().trim().min(1).max(20_000),
};

export const createHistoryEntrySchema = z.strictObject(shape);
export type HistoryEntryInput = z.output<typeof createHistoryEntrySchema>;

export const updateHistoryEntrySchema = z
  .strictObject(shape)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
export type HistoryEntryPatch = z.output<typeof updateHistoryEntrySchema>;
