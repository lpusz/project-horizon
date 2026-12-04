import { z } from 'zod';
import { idParam, updateApplicationSchema } from '../applications.schemas.js';
import {
  createHistoryEntrySchema,
  updateHistoryEntrySchema,
} from '../history/history.schemas.js';
import { createLinkSchema, updateLinkSchema } from '../links/links.schemas.js';

const applicationId = idParam.describe(
  'The application id, from list_applications',
);

export const getApplicationInput = z.strictObject({ applicationId });
export type GetApplicationInput = z.output<typeof getApplicationInput>;

// Updates take the same schemas as REST, nested under `changes`/`entry`/`link`: fields not
// given stay as they are, and unknown fields (userId, id) are rejected by the strict objects.
export const updateApplicationInput = z.strictObject({
  applicationId,
  changes: updateApplicationSchema.describe('Only the fields to change'),
});
export type UpdateApplicationInput = z.output<typeof updateApplicationInput>;

export const addHistoryEntryInput = z.strictObject({
  applicationId,
  entry: createHistoryEntrySchema,
});
export type AddHistoryEntryInput = z.output<typeof addHistoryEntryInput>;

export const updateHistoryEntryInput = z.strictObject({
  applicationId,
  entryId: idParam.describe('The history entry id, from get_application'),
  changes: updateHistoryEntrySchema.describe('Only the fields to change'),
});
export type UpdateHistoryEntryInput = z.output<typeof updateHistoryEntryInput>;

export const addLinkInput = z.strictObject({
  applicationId,
  link: createLinkSchema,
});
export type AddLinkInput = z.output<typeof addLinkInput>;

export const updateLinkInput = z.strictObject({
  applicationId,
  linkId: idParam.describe('The link id, from get_application'),
  changes: updateLinkSchema.describe('Only the fields to change'),
});
export type UpdateLinkInput = z.output<typeof updateLinkInput>;

export const addFileInput = z.strictObject({
  applicationId,
  fileName: z.string().trim().min(1).max(255).describe('For example cv.pdf'),
  // 10 MB of bytes is about 13.4 MB of base64; the cap leaves room for padding only.
  contentBase64: z
    .base64()
    .max(14_000_000)
    .describe(
      'The file content as raw base64, without a data: prefix. Max 10 MB decoded. Types: PDF, PNG, JPEG, WEBP, DOCX, ODT.',
    ),
});
export type AddFileInput = z.output<typeof addFileInput>;
