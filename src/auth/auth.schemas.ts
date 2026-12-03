import { z } from 'zod';

export const loginSchema = z.strictObject({
  username: z.string().trim().toLowerCase().min(1).max(64),
  password: z.string().min(1).max(128),
});

export type LoginBody = z.output<typeof loginSchema>;
