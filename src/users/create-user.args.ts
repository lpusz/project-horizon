import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { z } from 'zod';

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9._-]{1,64}$/,
      'use 1-64 letters, digits, dots, dashes or underscores',
    ),
  email: z.string().trim().toLowerCase().max(255).pipe(z.email()),
});

export type CreateUserArgs = z.output<typeof createUserSchema>;

export function parseCreateUserArgs(argv: string[]): CreateUserArgs {
  const { values } = parseArgs({
    args: argv,
    options: {
      username: { type: 'string' },
      email: { type: 'string' },
    },
    strict: true,
  });
  const parsed = createUserSchema.safeParse(values);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; '),
    );
  }
  return parsed.data;
}

// 18 random bytes = 144 bits, shown once; the database keeps only a scrypt hash.
export function generatePassword(): string {
  return randomBytes(18).toString('base64url');
}
