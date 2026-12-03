import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  // Comma-separated list of allowed browser origins. Empty means no cross-origin access.
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  // The session cookie is Secure by default; turn it off only for plain HTTP, e.g. through an SSH tunnel.
  COOKIE_SECURE: z.stringbool().default(true),
  // Where application attachments are stored; a persistent volume in production.
  UPLOADS_DIR: z.string().min(1).default('./tmp/uploads'),
  // Unset: Swagger UI is served outside production only.
  SWAGGER_ENABLED: z.stringbool().optional(),
});

export type Env = z.output<typeof envSchema>;
