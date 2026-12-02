import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

// Injected with @InjectDrizzle(); a type, not a class, so it is imported with `import type`.
export type Database = NodePgDatabase;
