import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get, Module } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications/applications-test-app.testing.js';
import { ApiKeyRoute } from '../auth/api-key.provider.js';
import { apiKeys } from './api-keys.schema.js';
import { ApiKeysService } from './api-keys.service.js';
import type { ApiKeySummary } from './api-keys.types.js';

// Stands in for /api/mcp: the only kind of route an API key may open.
@ApiKeyRoute()
@Controller('key-probe')
class KeyProbeController {
  @Get()
  whoAmI(@CurrentUser('id') userId: string): { userId: string } {
    return { userId };
  }
}

@Module({ controllers: [KeyProbeController] })
class KeyProbeModule {}

const bearer = (key: string) => ({ authorization: `Bearer ${key}` });

describe('ApiKeysController', () => {
  let t: ApplicationsTestApp;
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    t = await startApplicationsApp(undefined, [KeyProbeModule]);
    alice = await t.login('alice');
    bob = await t.login('bob');
  });

  afterAll(async () => {
    await t.close();
  });

  const list = async (cookie: string): Promise<ApiKeySummary[]> => {
    const res = await t.call(cookie, 'GET', '/api-keys');
    expect(res.status).toBe(200);
    return ((await res.json()) as { items: ApiKeySummary[] }).items;
  };

  it('401 for GET/POST/DELETE /api-keys without a session', async () => {
    expect((await t.call(undefined, 'GET', '/api-keys')).status).toBe(401);
    expect(
      (await t.call(undefined, 'POST', '/api-keys', { name: 'x' })).status,
    ).toBe(401);
    expect(
      (await t.call(undefined, 'DELETE', '/api-keys/0123456789abcdef')).status,
    ).toBe(401);
  });

  it('POST creates a key, returns it once with Cache-Control no-store; GET lists only the masked prefix', async () => {
    const res = await t.call(alice, 'POST', '/api-keys', {
      name: '  Claude Desktop  ',
    });
    expect(res.status).toBe(201);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = (await res.json()) as { key: string; apiKey: ApiKeySummary };
    expect(body.key).toMatch(/^hrz_[0-9a-f]{16}_[A-Za-z0-9_-]{43}$/);
    const id = body.key.split('_')[1] ?? '';
    expect(body.apiKey).toEqual({
      id,
      name: 'Claude Desktop',
      prefix: `hrz_${id.slice(0, 8)}`,
      createdAt: expect.any(String),
      lastUsedAt: null,
    });

    const items = await list(alice);
    const listed = items.find((item) => item.id === id);
    expect(listed).toEqual(body.apiKey);
    expect(listed).not.toHaveProperty('key');
    expect(listed).not.toHaveProperty('keyHash');
    expect(JSON.stringify(items)).not.toContain(body.key);
    expect(await list(bob)).toEqual([]);

    const [row] = await t.db.select().from(apiKeys).where(eq(apiKeys.id, id));
    expect(row?.keyHash).toBeDefined();
    expect(row?.keyHash).not.toBe(body.key);
    expect(row?.userId).toBe(t.users.alice.id);
  });

  it('POST answers 400 for an empty name, a 101-character name and an extra field', async () => {
    for (const body of [
      { name: '' },
      { name: '   ' },
      { name: 'x'.repeat(101) },
      { name: 'ok', userId: t.users.bob.id },
      {},
    ]) {
      expect((await t.call(alice, 'POST', '/api-keys', body)).status).toBe(400);
    }
  });

  it('POST answers 409 when the user already has 20 keys', async () => {
    const existing = (await list(bob)).length;
    const filler = Array.from({ length: 20 - existing }, (_, i) => ({
      id: i.toString(16).padStart(16, '0'),
      userId: t.users.bob.id,
      name: `filler ${i}`,
      keyHash: 'not-a-real-hash',
    }));
    await t.db.insert(apiKeys).values(filler);

    const res = await t.call(bob, 'POST', '/api-keys', { name: 'one more' });
    expect(res.status).toBe(409);
    expect(await list(bob)).toHaveLength(20);

    await t.db.delete(apiKeys).where(eq(apiKeys.userId, t.users.bob.id));
  });

  it("DELETE answers 204 and the key disappears from GET; 404 for bob's key with alice's session; 400 for a malformed id", async () => {
    const aliceKey = await t.createApiKey(alice, 'to revoke');
    const bobKey = await t.createApiKey(bob, 'bob key');
    const aliceId = aliceKey.split('_')[1] ?? '';
    const bobId = bobKey.split('_')[1] ?? '';

    expect((await t.call(alice, 'DELETE', `/api-keys/${bobId}`)).status).toBe(
      404,
    );
    expect((await list(bob)).map((item) => item.id)).toContain(bobId);

    expect((await t.call(alice, 'DELETE', `/api-keys/${aliceId}`)).status).toBe(
      204,
    );
    expect((await list(alice)).map((item) => item.id)).not.toContain(aliceId);
    expect((await t.call(alice, 'DELETE', `/api-keys/${aliceId}`)).status).toBe(
      404,
    );

    for (const malformed of ['xyz', 'ABCDEF0123456789', '0123456789abcdef0']) {
      expect(
        (await t.call(alice, 'DELETE', `/api-keys/${malformed}`)).status,
      ).toBe(400);
    }
  });

  it('an API key cannot manage keys: POST/DELETE /api-keys with Bearer key and no cookie answers 401', async () => {
    const key = await t.createApiKey(alice, 'agent');
    const id = key.split('_')[1] ?? '';

    const post = await t.call(
      undefined,
      'POST',
      '/api-keys',
      { name: 'minted by agent' },
      bearer(key),
    );
    expect(post.status).toBe(401);
    const get = await t.call(
      undefined,
      'GET',
      '/api-keys',
      undefined,
      bearer(key),
    );
    expect(get.status).toBe(401);
    const del = await t.call(
      undefined,
      'DELETE',
      `/api-keys/${id}`,
      undefined,
      bearer(key),
    );
    expect(del.status).toBe(401);

    const names = (await list(alice)).map((item) => item.name);
    expect(names).toContain('agent');
    expect(names).not.toContain('minted by agent');
  });

  it('an API key is ignored on REST routes: GET /applications and DELETE /applications/:id with Bearer key answer 401 and nothing is deleted', async () => {
    const key = await t.createApiKey(alice, 'rest probe');
    const created = await t.call(alice, 'POST', '/applications', {
      company: 'Acme Corp',
      position: 'Backend Developer',
      appliedOn: '2026-01-05',
    });
    const { id } = (await created.json()) as { id: string };

    const get = await t.call(
      undefined,
      'GET',
      '/applications',
      undefined,
      bearer(key),
    );
    expect(get.status).toBe(401);
    const del = await t.call(
      undefined,
      'DELETE',
      `/applications/${id}`,
      undefined,
      bearer(key),
    );
    expect(del.status).toBe(401);
    expect((await t.call(alice, 'GET', `/applications/${id}`)).status).toBe(
      200,
    );
  });

  it('a key signs its user in on an @ApiKeyRoute() route and records when it was used', async () => {
    const key = await t.createApiKey(alice, 'probe');
    const id = key.split('_')[1] ?? '';

    const res = await t.call(
      undefined,
      'GET',
      '/key-probe',
      undefined,
      bearer(key),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: t.users.alice.id });
    const used = (await list(alice)).find((item) => item.id === id);
    expect(used?.lastUsedAt).toEqual(expect.any(String));

    const tampered = `${key.slice(0, -1)}${key.endsWith('A') ? 'B' : 'A'}`;
    expect(
      (
        await t.call(
          undefined,
          'GET',
          '/key-probe',
          undefined,
          bearer(tampered),
        )
      ).status,
    ).toBe(401);
  });

  it('sends the Bearer challenge only on @ApiKeyRoute() routes', async () => {
    const rest = await t.call(undefined, 'GET', '/applications');
    expect(rest.status).toBe(401);
    expect(rest.headers.get('www-authenticate')).toBeNull();

    const probe = await t.call(undefined, 'GET', '/key-probe');
    expect(probe.status).toBe(401);
    expect(probe.headers.get('www-authenticate')).toBe('Bearer realm="mcp"');
  });

  it('a failing lastUsedAt write does not refuse the key', async () => {
    const key = await t.createApiKey(alice, 'flaky store');
    const markUsed = vi
      .spyOn(t.app.get(ApiKeysService), 'markUsed')
      .mockRejectedValueOnce(new Error('database unavailable'));

    const res = await t.call(
      undefined,
      'GET',
      '/key-probe',
      undefined,
      bearer(key),
    );
    expect(res.status).toBe(200);
    expect(markUsed).toHaveBeenCalledOnce();
    markUsed.mockRestore();
  });

  it('an @ApiKeyRoute() route refuses a session cookie, a revoked key and a deactivated user', async () => {
    expect((await t.call(alice, 'GET', '/key-probe')).status).toBe(401);

    const revoked = await t.createApiKey(alice, 'revoked');
    await t.call(alice, 'DELETE', `/api-keys/${revoked.split('_')[1] ?? ''}`);
    expect(
      (await t.call(undefined, 'GET', '/key-probe', undefined, bearer(revoked)))
        .status,
    ).toBe(401);

    const key = await t.createApiKey(bob, 'deactivated');
    t.deactivate('bob');
    expect(
      (await t.call(undefined, 'GET', '/key-probe', undefined, bearer(key)))
        .status,
    ).toBe(401);
  });
});
