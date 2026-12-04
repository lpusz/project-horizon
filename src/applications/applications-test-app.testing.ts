import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { PasswordHasher } from '@nestjs/authentication';
import type { DynamicModule, Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { getDrizzleToken } from '@nestjs/drizzle';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { InMemoryDisk, StorageModule } from '@nestjs/storage';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { ApiKeysModule } from '../api-keys/api-keys.module.js';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { DrizzleSessionStore } from '../auth/session.store.js';
import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../database/test-database.testing.js';
import { McpServerModule } from '../mcp/mcp.module.js';
import { UsersRepository } from '../users/users.repository.js';
import { UsersService } from '../users/users.service.js';
import type { AuthUser } from '../users/users.types.js';
import { ApplicationsModule } from './applications.module.js';

type TestUserName = 'alice' | 'bob';

// A self-hosted instance's own domain, as CORS_ORIGINS would list it.
export const TEST_CORS_ORIGIN = 'https://horizon.example.com';

export type ApplicationsTestApp = {
  app: NestExpressApplication;
  db: TestDatabase['db'];
  disk: InMemoryDisk;
  base: string;
  users: Record<TestUserName, AuthUser>;
  // Signs in through the real /auth/login and returns the session cookie.
  login: (name: TestUserName) => Promise<string>;
  // Creates a key through the real POST /api-keys and returns the whole key.
  createApiKey: (cookie: string, name?: string) => Promise<string>;
  // An MCP client over real HTTP to /api/mcp, so the body parser and the guard are in the loop.
  connectMcp: (
    key?: string,
    headers?: Record<string, string>,
  ) => Promise<Client>;
  // From now on the user counts as inactive, as after deactivating the account.
  deactivate: (name: TestUserName) => void;
  call: (
    cookie: string | undefined,
    method: string,
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ) => Promise<Response>;
  close: () => Promise<void>;
};

// The real HTTP stack, auth guard and SQL (PGlite); only user lookup and the session store are faked.
export async function startApplicationsApp(
  configure: (builder: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
  extraImports: Type[] = [],
): Promise<ApplicationsTestApp> {
  const database = await createTestDatabase();
  const users: Record<TestUserName, AuthUser> = {
    alice: await createUser(database, 'alice'),
    bob: await createUser(database, 'bob'),
  };
  const inactive = new Set<string>();
  const disk = new InMemoryDisk();
  const builder = testingModule(database, disk, users, inactive, extraImports);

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
    deactivate: (name) => inactive.add(users[name].id),
    ...httpClient(base),
    close: async () => {
      await app.close();
      await database.close();
    },
  };
}

function testingModule(
  database: TestDatabase,
  disk: InMemoryDisk,
  users: Record<TestUserName, AuthUser>,
  inactive: Set<string>,
  extraImports: Type[],
): TestingModuleBuilder {
  return Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [
          () => ({ COOKIE_SECURE: false, CORS_ORIGINS: [TEST_CORS_ORIGIN] }),
        ],
      }),
      databaseModule(database),
      StorageModule.forRoot({ disks: { default: disk } }),
      AuthModule,
      ApiKeysModule,
      ApplicationsModule,
      McpServerModule,
      ...extraImports,
    ],
  })
    .overrideProvider(UsersService)
    .useValue(fakeUsersService(users, inactive))
    .overrideProvider(UsersRepository)
    .useValue({})
    .overrideProvider(DrizzleSessionStore)
    .useValue({})
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }));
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

function fakeUsersService(
  users: Record<TestUserName, AuthUser>,
  inactive: Set<string>,
) {
  const all = Object.values(users);
  return {
    verifyPassword: async (username: string) =>
      all.find((user) => user.username === username) ?? null,
    findActiveById: async (id: string) =>
      inactive.has(id) ? null : (all.find((user) => user.id === id) ?? null),
    provisionIfNeeded: async () => undefined,
    getProfile: async (id: string) => ({
      ...all.find((user) => user.id === id),
      settings: { locale: 'pl', theme: 'light' },
    }),
  };
}

function httpClient(
  base: string,
): Pick<ApplicationsTestApp, 'login' | 'createApiKey' | 'call' | 'connectMcp'> {
  const call: ApplicationsTestApp['call'] = (
    cookie,
    method,
    path,
    body,
    headers = {},
  ) =>
    fetch(`${base}${path}`, {
      method,
      headers: {
        ...headers,
        ...(cookie ? { cookie } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  return {
    login: async (name) => {
      const res = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: name, password: 'test-password-123' }),
      });
      return (res.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';
    },
    createApiKey: async (cookie, name = 'Claude Desktop') => {
      const res = await call(cookie, 'POST', '/api-keys', { name });
      if (res.status !== 201)
        throw new Error(`API key not created: ${res.status}`);
      return ((await res.json()) as { key: string }).key;
    },
    call,
    connectMcp: (key, headers) => connectMcp(base, key, headers),
  };
}

async function connectMcp(
  base: string,
  key?: string,
  headers: Record<string, string> = {},
): Promise<Client> {
  const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
    requestInit: {
      headers: {
        ...headers,
        ...(key ? { authorization: `Bearer ${key}` } : {}),
      },
    },
  });
  const client = new Client({ name: 'horizon-test', version: '0.0.0' });
  await client.connect(transport);
  return client;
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
