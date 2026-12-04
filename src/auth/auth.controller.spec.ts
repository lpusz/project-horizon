import { ConfigModule } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import { ApiKeysRepository } from '../api-keys/api-keys.repository.js';
import { configureApp } from '../app.setup.js';
import { UsersRepository } from '../users/users.repository.js';
import { UsersService } from '../users/users.service.js';
import type { AuthUser, UserProfile } from '../users/users.types.js';
import { AuthModule } from './auth.module.js';
import { DrizzleSessionStore } from './session.store.js';

const user: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  username: 'testuser',
  email: 'test@example.com',
};
const profile: UserProfile = {
  ...user,
  settings: { locale: 'pl', theme: 'light' },
};

describe('AuthController', () => {
  const users = {
    verifyPassword: vi.fn(),
    findActiveById: vi.fn(),
    provisionIfNeeded: vi.fn(),
    getProfile: vi.fn(),
  };
  let app: NestExpressApplication;
  let base: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ COOKIE_SECURE: false, CORS_ORIGINS: [] })],
        }),
        AuthModule,
      ],
    })
      .overrideProvider(UsersService)
      .useValue(users)
      .overrideProvider(UsersRepository)
      .useValue({})
      .overrideProvider(ApiKeysRepository)
      .useValue({})
      // Not registering a store leaves the package's in-memory one, fine outside production.
      .overrideProvider(DrizzleSessionStore)
      .useValue({})
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = `${await app.getUrl()}/api/auth`;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    users.verifyPassword.mockResolvedValue(user);
    users.findActiveById.mockResolvedValue(user);
    users.getProfile.mockResolvedValue(profile);
  });

  const post = (path: string, body: unknown, headers: HeadersInit = {}) =>
    fetch(`${base}/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  const cookieOf = (res: Response) =>
    (res.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';
  const login = () =>
    post('login', { username: 'testuser', password: 'test-password-123' });

  it('login answers 200, sets an HttpOnly session cookie and returns the profile', async () => {
    const res = await login();
    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie()[0]).toMatch(/HttpOnly/i);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ user: profile });
    expect(text).not.toMatch(/password_?hash/i);
    expect(users.provisionIfNeeded).toHaveBeenCalledWith(user.id);
  });

  it('login lowercases and trims the username', async () => {
    await post('login', { username: '  TestUser ', password: 'x' });
    expect(users.verifyPassword).toHaveBeenCalledWith('testuser', 'x');
  });

  it('login answers 401 with the same body for a wrong password and an unknown user', async () => {
    users.verifyPassword.mockResolvedValue(null);
    const first = await post('login', { username: 'testuser', password: 'a' });
    const second = await post('login', { username: 'ghost', password: 'b' });
    expect(first.status).toBe(401);
    expect(second.status).toBe(401);
    expect(await first.json()).toEqual(await second.json());
    expect(users.provisionIfNeeded).not.toHaveBeenCalled();
  });

  it('login answers 400 for an extra field and for a missing password', async () => {
    const extra = await post('login', {
      username: 'testuser',
      password: 'x',
      role: 'admin',
    });
    const missing = await post('login', { username: 'testuser' });
    expect(extra.status).toBe(400);
    expect(missing.status).toBe(400);
  });

  it('login posted from another site answers 403', async () => {
    const res = await post(
      'login',
      { username: 'testuser', password: 'test-password-123' },
      { origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' },
    );
    expect(res.status).toBe(403);
  });

  it('me without a cookie answers 401', async () => {
    expect((await fetch(`${base}/me`)).status).toBe(401);
  });

  it('me with the session cookie answers 200 with the profile', async () => {
    const cookie = cookieOf(await login());
    const res = await fetch(`${base}/me`, { headers: { cookie } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ user: profile });
  });

  it('me answers 401 once the user is deactivated', async () => {
    const cookie = cookieOf(await login());
    users.findActiveById.mockResolvedValue(null);
    const res = await fetch(`${base}/me`, { headers: { cookie } });
    expect(res.status).toBe(401);
  });

  it('logout answers 204 and the same cookie then gets 401 on me', async () => {
    const cookie = cookieOf(await login());
    const out = await post('logout', {}, { cookie });
    expect(out.status).toBe(204);
    const res = await fetch(`${base}/me`, { headers: { cookie } });
    expect(res.status).toBe(401);
  });

  it('logout without a session answers 401', async () => {
    expect((await post('logout', {})).status).toBe(401);
  });
});
