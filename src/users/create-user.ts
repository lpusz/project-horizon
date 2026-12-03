import { PasswordHasher } from '@nestjs/authentication';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { envSchema } from '../config/env.config.js';
import { generatePassword, parseCreateUserArgs } from './create-user.args.js';
import { users } from './users.schema.js';

// Accounts are created by an operator, not through the UI. Run inside the app container:
//   node dist/users/create-user.js --username <name> --email <address>
// Running it again for an existing username issues a new password.
const { username, email } = parseCreateUserArgs(process.argv.slice(2));
const { DATABASE_URL } = envSchema
  .pick({ DATABASE_URL: true })
  .parse(process.env);

const password = generatePassword();
const passwordHash = await new PasswordHasher().hash(password);

const db = drizzle({ connection: DATABASE_URL });
try {
  await db
    .insert(users)
    .values({ username, email, passwordHash })
    .onConflictDoUpdate({
      target: users.username,
      set: { passwordHash, updatedAt: sql`now()` },
    });
} finally {
  await db.$client.end();
}

console.log(`username: ${username}`);
console.log(`password: ${password}`);
console.log('The password is not stored anywhere else: note it now.');
