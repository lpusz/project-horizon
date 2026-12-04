import type { Client } from '@modelcontextprotocol/client';
import {
  startApplicationsApp,
  TEST_CORS_ORIGIN,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';

type Json = Record<string, unknown> & { id: string };

const bearer = (key: string) => ({ authorization: `Bearer ${key}` });
const mcpHeaders = { accept: 'application/json, text/event-stream' };
const listRequest = { jsonrpc: '2.0', id: 1, method: 'tools/list' };

async function callTool(
  client: Client,
  name: string,
  args: Record<string, unknown> = {},
): Promise<{ isError: boolean; text: string }> {
  const result = await client.callTool({ name, arguments: args });
  const [first] = result.content;
  return {
    isError: result.isError === true,
    text: first?.type === 'text' ? first.text : '',
  };
}

describe('MCP endpoint', () => {
  let t: ApplicationsTestApp;
  let alice: string;
  let bob: string;
  let aliceKey: string;
  let client: Client;
  const ids: Record<string, string> = {};

  const create = async (cookie: string, body: Record<string, unknown>) => {
    const res = await t.call(cookie, 'POST', '/applications', body);
    expect(res.status).toBe(201);
    return ((await res.json()) as Json).id;
  };

  beforeAll(async () => {
    t = await startApplicationsApp();
    alice = await t.login('alice');
    bob = await t.login('bob');
    ids.acme = await create(alice, {
      company: 'Acme Corp',
      position: 'Backend Developer',
      appliedOn: '2026-01-05',
    });
    ids.globex = await create(alice, {
      company: 'Globex',
      position: 'Platform Engineer',
      appliedOn: '2026-02-10',
    });
    ids.bobs = await create(bob, {
      company: 'Initech',
      position: 'Tester',
      appliedOn: '2026-03-01',
    });
    aliceKey = await t.createApiKey(alice, 'Claude Desktop');
    client = await t.connectMcp(aliceKey);
  });

  afterAll(async () => {
    await client.close();
    await t.close();
  });

  it('POST /api/mcp without a key answers 401 with a Bearer challenge', async () => {
    const res = await t.call(
      undefined,
      'POST',
      '/mcp',
      listRequest,
      mcpHeaders,
    );
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toBe('Bearer realm="mcp"');
  });

  it('POST /api/mcp with a malformed or unknown hrz_ key answers 401', async () => {
    const unknown = `hrz_0123456789abcdef_${'A'.repeat(43)}`;
    for (const key of ['hrz_nope', unknown, 'not-a-key']) {
      const res = await t.call(undefined, 'POST', '/mcp', listRequest, {
        ...mcpHeaders,
        ...bearer(key),
      });
      expect(res.status).toBe(401);
    }
  });

  it('POST /api/mcp with only a session cookie answers 401', async () => {
    const res = await t.call(alice, 'POST', '/mcp', listRequest, mcpHeaders);
    expect(res.status).toBe(401);
  });

  it('the read tools are annotated read-only', async () => {
    const { tools } = await client.listTools();
    for (const name of ['get_application', 'list_applications'])
      expect(
        tools.find((tool) => tool.name === name)?.annotations?.readOnlyHint,
      ).toBe(true);
  });

  it("list_applications returns only the key owner's applications and applies q/sort", async () => {
    const all = await callTool(client, 'list_applications');
    expect(all.isError).toBe(false);
    const { items } = JSON.parse(all.text) as { items: Json[] };
    expect(items.map((item) => item.id)).toEqual([ids.globex, ids.acme]);

    const sorted = await callTool(client, 'list_applications', {
      sort: 'company',
      order: 'asc',
    });
    expect(
      (JSON.parse(sorted.text) as { items: Json[] }).items.map((i) => i.id),
    ).toEqual([ids.acme, ids.globex]);

    const searched = await callTool(client, 'list_applications', {
      q: 'globex',
    });
    expect(
      (JSON.parse(searched.text) as { items: Json[] }).items.map((i) => i.id),
    ).toEqual([ids.globex]);

    const rejected = await callTool(client, 'list_applications', {
      sort: 'salary',
    });
    expect(rejected.isError).toBe(true);

    const invalidFilter = await callTool(client, 'list_applications', {
      appliedPeriod: 'last_1000d',
    });
    expect(invalidFilter.isError).toBe(true);
  });

  it('get_application returns history, links and file metadata', async () => {
    const path = `/applications/${ids.acme}`;
    await t.call(alice, 'POST', `${path}/history`, {
      occurredOn: '2026-01-10',
      content: 'Phone screen',
    });
    await t.call(alice, 'POST', `${path}/links`, {
      label: 'Offer',
      url: 'https://acme.example.com/jobs/1',
    });
    const form = new FormData();
    const pdf = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n';
    form.append('file', new Blob([pdf], { type: 'application/pdf' }), 'cv.pdf');
    const uploaded = await fetch(`${t.base}${path}/files`, {
      method: 'POST',
      headers: { cookie: alice },
      body: form,
    });
    expect(uploaded.status).toBe(201);

    const result = await callTool(client, 'get_application', {
      applicationId: ids.acme,
    });
    expect(result.isError).toBe(false);
    const details = JSON.parse(result.text) as Json & {
      history: { content: string }[];
      links: { url: string }[];
      files: Json[];
    };
    expect(details.company).toBe('Acme Corp');
    expect(details.history.map((entry) => entry.content)).toEqual([
      'Phone screen',
    ]);
    expect(details.links.map((link) => link.url)).toEqual([
      'https://acme.example.com/jobs/1',
    ]);
    expect(details.files).toEqual([
      expect.objectContaining({ fileName: 'cv.pdf' }),
    ]);
    expect(details.files[0]).not.toHaveProperty('storageKey');
  });

  it(`get_application of bob's application with alice's key is a tool error "Application not found"`, async () => {
    const result = await callTool(client, 'get_application', {
      applicationId: ids.bobs,
    });
    expect(result).toEqual({ isError: true, text: 'Application not found' });

    const malformed = await callTool(client, 'get_application', {
      applicationId: 'not-a-uuid',
    });
    expect(malformed.isError).toBe(true);
  });

  it('a valid key updates lastUsedAt', async () => {
    await client.listTools();
    const res = await t.call(alice, 'GET', '/api-keys');
    const { items } = (await res.json()) as {
      items: { name: string; lastUsedAt: string | null }[];
    };
    const used = items.find((item) => item.name === 'Claude Desktop');
    expect(used?.lastUsedAt).toEqual(expect.any(String));
  });

  it('answers 403 for a browser Origin outside the allowed list and serves CORS_ORIGINS and localhost', async () => {
    const foreign = await t.call(undefined, 'POST', '/mcp', listRequest, {
      ...mcpHeaders,
      ...bearer(aliceKey),
      origin: 'https://evil.example.net',
    });
    expect(foreign.status).toBe(403);

    for (const origin of [TEST_CORS_ORIGIN, 'http://localhost:4200']) {
      const browser = await t.connectMcp(aliceKey, { origin });
      expect((await browser.listTools()).tools).toHaveLength(9);
      await browser.close();
    }
  });

  it('accepts an MCP body larger than the REST limit, while POST /api/applications with a 1 MB body still answers 413', async () => {
    const big = await callTool(client, 'get_application', {
      applicationId: 'x'.repeat(1024 * 1024),
    });
    expect(big.isError).toBe(true);

    const rest = await t.call(alice, 'POST', '/applications', {
      company: 'Acme Corp',
      position: 'Backend Developer',
      appliedOn: '2026-01-05',
      notes: 'x'.repeat(1024 * 1024),
    });
    expect(rest.status).toBe(413);
  });

  it('accepts a large body on /api/mcp/ with a trailing slash too', async () => {
    const res = await fetch(`${t.base}/mcp/`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...bearer(aliceKey),
      },
      body: JSON.stringify({
        ...listRequest,
        params: { pad: 'x'.repeat(600 * 1024) },
      }),
    });
    expect(res.status).not.toBe(413);
  });

  it('a key stops working right after DELETE /api/api-keys/:id', async () => {
    const key = await t.createApiKey(alice, 'short-lived');
    const revocable = await t.connectMcp(key);
    expect((await revocable.listTools()).tools).toHaveLength(9);

    const id = key.split('_')[1] ?? '';
    expect((await t.call(alice, 'DELETE', `/api-keys/${id}`)).status).toBe(204);
    const res = await t.call(undefined, 'POST', '/mcp', listRequest, {
      ...mcpHeaders,
      ...bearer(key),
    });
    expect(res.status).toBe(401);
    await expect(callTool(revocable, 'list_applications')).rejects.toThrow();
    await revocable.close();
  });

  it('a key stops working after the user is deactivated', async () => {
    const key = await t.createApiKey(bob, 'bob agent');
    const before = await t.connectMcp(key);
    expect((await before.listTools()).tools).toHaveLength(9);
    await before.close();

    t.deactivate('bob');
    const res = await t.call(undefined, 'POST', '/mcp', listRequest, {
      ...mcpHeaders,
      ...bearer(key),
    });
    expect(res.status).toBe(401);
  });
});
