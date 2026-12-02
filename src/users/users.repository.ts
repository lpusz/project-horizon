import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { userSettings } from './user-settings.schema.js';
import { users } from './users.schema.js';
import type { AuthUser, UserCredentials, UserProfile } from './users.types.js';

const authUserColumns = {
  id: users.id,
  username: users.username,
  email: users.email,
};

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async findCredentials(
    username: string,
  ): Promise<UserCredentials | undefined> {
    const [row] = await this.db
      .select({
        ...authUserColumns,
        passwordHash: users.passwordHash,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.username, username));
    if (!row) return undefined;
    const { passwordHash, isActive, ...user } = row;
    return { user, passwordHash, isActive };
  }

  async findActiveById(id: string): Promise<AuthUser | undefined> {
    const [row] = await this.db
      .select(authUserColumns)
      .from(users)
      .where(and(eq(users.id, id), eq(users.isActive, true)));
    return row;
  }

  async isInitialized(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ isInitialized: users.isInitialized })
      .from(users)
      .where(eq(users.id, id));
    return row?.isInitialized ?? false;
  }

  // Idempotent, so two first logins racing each other both succeed and create one settings row.
  async provision(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .insert(userSettings)
        .values({ userId: id })
        .onConflictDoNothing({ target: userSettings.userId });
      await tx
        .update(users)
        .set({ isInitialized: true, updatedAt: sql`now()` })
        .where(eq(users.id, id));
    });
  }

  async findProfile(id: string): Promise<UserProfile | undefined> {
    const [row] = await this.db
      .select({
        ...authUserColumns,
        locale: userSettings.locale,
        theme: userSettings.theme,
      })
      .from(users)
      .innerJoin(userSettings, eq(userSettings.userId, users.id))
      .where(eq(users.id, id));
    if (!row) return undefined;
    const { locale, theme, ...user } = row;
    return { ...user, settings: { locale, theme } };
  }
}
