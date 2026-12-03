import { z } from 'zod';
import { httpUrl } from '../applications.schemas.js';

const shape = {
  label: z.string().trim().min(1).max(200),
  url: httpUrl,
};

export const createLinkSchema = z.strictObject(shape);
export type LinkInput = z.output<typeof createLinkSchema>;

export const updateLinkSchema = z
  .strictObject(shape)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
export type LinkPatch = z.output<typeof updateLinkSchema>;
