import { PasswordHasher } from '@nestjs/authentication';
import type { DynamicModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { getDrizzleToken } from '@nestjs/drizzle';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { InMemoryDisk, StorageModule } from '@nestjs/storage';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { DrizzleSessionStore } from '../auth/session.store.js';
import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../database/test-database.testing.js';
import { UsersRepository } from '../users/users.repository.js';
import { UsersService } from '../users/users.service.js';
import type { AuthUser } from '../users/users.types.js';
import { ApplicationsModule } from './applications.module.js';

type TestUserName = 'alice' | 'bob';

export type ApplicationsTestApp = {
  app: NestExpressApplication;
  db: TestDatabase['db'];
  disk: InMemoryDisk;
  base: string;
  users: Record<TestUserName, AuthUser>;
  // Signs in through the real /auth/login and returns the session cookie.
  login: (name: TestUserName) => Promise<string>;
  call: (
    cookie: string | undefined,
    method: string,
    path: string,
    body?: unknown,
  ) => Promise<Response>;
  close: () => Promise<void>;
};

// The real HTTP stack, auth guard and SQL (PGlite); only user lookup and the session store are faked.
export async function startApplicationsApp(
  configure: (builder: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
): Promise<ApplicationsTestApp> {
  const database = await createTestDatabase();
  const users: Record<TestUserName, AuthUser> = {
    alice: await createUser(database, 'alice'),
    bob: await createUser(database, 'bob'),
  };
  const disk = new InMemoryDisk();
  const builder = Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ COOKIE_SECURE: false, CORS_ORIGINS: [] })],
      }),
      databaseModule(database),
      StorageModule.forRoot({ disks: { default: disk } }),
      AuthModule,
      ApplicationsModule,
    ],
  })
    .overrideProvider(UsersService)
    .useValue(fakeUsersService(users))
    .overrideProvider(UsersRepository)
    .useValue({})
    .overrideProvider(DrizzleSessionStore)
    .useValue({})
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }));

  const moduleRef = await configure(builder).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const base = `${await app.getUrl()}/api`;

  return {
    app,
    db: database.db,
    disk,
    base,
    users,
    ...httpClient(base),
    close: async () => {
      await app.close();
      await database.close();
    },
  };
}

class TestDatabaseModule {}

// Stands in for DatabaseModule: every repository gets the PGlite database.
function databaseModule(database: TestDatabase): DynamicModule {
  return {
    module: TestDatabaseModule,
    global: true,
    providers: [{ provide: getDrizzleToken(), useValue: database.db }],
    exports: [getDrizzleToken()],
  };
}

function fakeUsersService(users: Record<TestUserName, AuthUser>) {
  const all = Object.values(users);
  return {
    verifyPassword: async (username: string) =>
      all.find((user) => user.username === username) ?? null,
    findActiveById: async (id: string) =>
      all.find((user) => user.id === id) ?? null,
    provisionIfNeeded: async () => undefined,
    getProfile: async (id: string) => ({
      ...all.find((user) => user.id === id),
      settings: { locale: 'pl', theme: 'light' },
    }),
  };
}

function httpClient(base: string): Pick<ApplicationsTestApp, 'login' | 'call'> {
  return {
    login: async (name) => {
      const res = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: name, password: 'test-password-123' }),
      });
      return (res.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';
    },
    call: (cookie, method, path, body) =>
      fetch(`${base}${path}`, {
        method,
        headers: {
          ...(cookie ? { cookie } : {}),
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
  };
}

async function createUser(
  database: TestDatabase,
  username: TestUserName,
): Promise<AuthUser> {
  return {
    id: await insertTestUser(database.db, username),
    username,
    email: `${username}@example.com`,
  };
}
