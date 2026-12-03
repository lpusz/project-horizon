import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, lt, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { sessions } from './auth.schema.js';

type SessionRow = typeof sessions.$inferSelect;

// Optional fields come back absent, never null: that is the SessionStore contract.
function toRecord(row: SessionRow): SessionRecord {
  const { mfa, metadata, ...rest } = row;
  return {
    ...rest,
    ...(mfa ? { mfa } : {}),
    ...(metadata ? { metadata } : {}),
  };
}

@Injectable()
export class DrizzleSessionStore implements SessionStore {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.id, id));
    return row && toRecord(row);
  }

  async createSession(record: SessionRecord): Promise<void> {
    // Creating a session is the natural moment to drop expired ones, which keeps the table bounded.
    await this.db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`));
    await this.db.insert(sessions).values({
      id: record.id,
      userId: record.userId,
      createdAt: record.createdAt,
      lastActiveAt: record.lastActiveAt,
      expiresAt: record.expiresAt,
      mfa: record.mfa ?? null,
      metadata: record.metadata ?? null,
    });
  }

  // One conditional write: a read-then-write could revive a session that a sign-out just deleted.
  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.db
      .update(sessions)
      .set({ lastActiveAt })
      .where(and(eq(sessions.id, id), lt(sessions.lastActiveAt, lastActiveAt)));
  }

  async deleteSession(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(sessions)
      .where(eq(sessions.id, id))
      .returning({ id: sessions.id });
    return deleted.length > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, userId));
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.userId, userId));
  }
}
