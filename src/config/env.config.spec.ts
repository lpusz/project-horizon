import { envSchema } from './env.config.js';

const valid = { DATABASE_URL: 'postgres://u:p@localhost:5432/db' };

describe('envSchema', () => {
  it('applies defaults', () => {
    const env = envSchema.parse(valid);
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      CORS_ORIGINS: [],
    });
  });

  it('stores uploads under ./tmp/uploads unless told otherwise', () => {
    expect(envSchema.parse(valid).UPLOADS_DIR).toBe('./tmp/uploads');
    expect(
      envSchema.parse({ ...valid, UPLOADS_DIR: '/data/uploads' }).UPLOADS_DIR,
    ).toBe('/data/uploads');
    expect(envSchema.safeParse({ ...valid, UPLOADS_DIR: '' }).success).toBe(
      false,
    );
  });

  it('splits CORS_ORIGINS into a trimmed list', () => {
    const env = envSchema.parse({
      ...valid,
      CORS_ORIGINS: 'https://a.test, https://b.test,',
    });
    expect(env.CORS_ORIGINS).toEqual(['https://a.test', 'https://b.test']);
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(envSchema.safeParse({}).success).toBe(false);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(envSchema.safeParse({ ...valid, NODE_ENV: 'staging' }).success).toBe(
      false,
    );
  });

  it('keeps the session cookie Secure unless told otherwise', () => {
    expect(envSchema.parse(valid).COOKIE_SECURE).toBe(true);
    expect(
      envSchema.parse({ ...valid, COOKIE_SECURE: 'false' }).COOKIE_SECURE,
    ).toBe(false);
  });
});
