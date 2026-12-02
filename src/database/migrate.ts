import { existsSync, readdirSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { envSchema } from '../config/env.config.js';

// Runs as a release step (compose `migrate` service, CI), never from every app instance at boot.
const migrationsFolder = './drizzle';
const { DATABASE_URL } = envSchema
  .pick({ DATABASE_URL: true })
  .parse(process.env);

const hasMigrations =
  existsSync(migrationsFolder) &&
  readdirSync(migrationsFolder).some((entry) => !entry.startsWith('.'));

if (hasMigrations) {
  const db = drizzle({ connection: DATABASE_URL });
  await migrate(db, { migrationsFolder });
  await db.$client.end();
  console.log('Migrations applied');
} else {
  console.log('No migrations to apply');
}
