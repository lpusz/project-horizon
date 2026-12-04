import { z } from 'zod';

export const createApiKeySchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
});
export type CreateApiKeyBody = z.output<typeof createApiKeySchema>;

export const apiKeyIdParam = z.string().regex(/^[0-9a-f]{16}$/);
