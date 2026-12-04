import type { Client } from '@modelcontextprotocol/client';
import { DiscoveryService, Reflector } from '@nestjs/core';
import { McpRegistry } from '@nestjs/mcp';
import { API_KEY_ROUTE } from '../../auth/api-key.provider.js';
import type { ApplicationsTestApp } from '../applications-test-app.testing.js';
import {
  callTool,
  pdfBytes,
  startMcpWriteKit,
  tick,
  type Json,
  type McpWriteKit,
} from './mcp-write-kit.testing.js';

const ALL_TOOLS = [
  'add_file',
  'add_history_entry',
  'add_link',
  'create_application',
  'get_application',
  'list_applications',
  'update_application',
  'update_history_entry',
  'update_link',
];

describe('MCP write tools', () => {
  let kit: McpWriteKit;
  let t: ApplicationsTestApp;
  let client: Client;
  let alice: string;
  let bob: string;
  let bobsId: string;
  let details: McpWriteKit['details'];
  let ok: McpWriteKit['ok'];
  let newApp: McpWriteKit['newApp'];

  beforeAll(async () => {
    kit = await startMcpWriteKit();
    ({ t, client, alice, bob, bobsId, details, ok, newApp } = kit);
  });

  afterAll(() => kit.close());

  it('tools/list has exactly the 9 tools, none deletes and writes are not destructive', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(ALL_TOOLS);
    for (const tool of tools) {
      expect(tool.name).not.toMatch(/delete|remove/i);
      if (!tool.annotations?.readOnlyHint)
        expect(tool.annotations?.destructiveHint).toBe(false);
      if (tool.name.startsWith('update_'))
        expect(tool.annotations?.idempotentHint).toBe(true);
    }
  });

  it('create and update schemas describe the dictionary values', async () => {
    const { tools } = await client.listTools();
    const wanted = [
      'no_response',
      'in_progress',
      'offer',
      'rejected',
      'closed',
      'Brak odpowiedzi',
      'low',
      'medium',
      'high',
      'employee',
      'manager',
      'uop',
      'b2b',
      'onsite',
      'hybrid',
      'remote',
      'YYYY-MM-DD',
    ];
    for (const name of ['create_application', 'update_application']) {
      const schema = JSON.stringify(
        tools.find((tool) => tool.name === name)?.inputSchema,
      );
      for (const value of wanted) expect(schema, name).toContain(value);
    }
  });

  it('every class that owns a tool is an @ApiKeyRoute()', () => {
    const { tools } = t.app.get(McpRegistry);
    const providers = t.app.get(DiscoveryService).getProviders();
    const reflector = t.app.get(Reflector);
    expect(tools).toHaveLength(ALL_TOOLS.length);
    for (const tool of tools) {
      const className = tool.where.split('.')[0];
      const owner = providers.find((p) => p.metatype?.name === className);
      expect(owner?.metatype, tool.where).toBeDefined();
      expect(
        owner?.metatype && reflector.get(API_KEY_ROUTE, owner.metatype),
        tool.where,
      ).toBe(true);
    }
  });

  it('an MCP request without Authorization and a body over 512kb is 413', async () => {
    const res = await fetch(`${t.base}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ pad: 'x'.repeat(600 * 1024) }),
    });
    expect(res.status).toBe(413);
  });

  it('a Bearer token that is not an API key does not get the large limit', async () => {
    const res = await fetch(`${t.base}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: 'Bearer not-a-key',
      },
      body: JSON.stringify({ pad: 'x'.repeat(600 * 1024) }),
    });
    expect(res.status).toBe(413);
  });

  it('create_application stores all fields with defaults and shows for the session', async () => {
    const created = await ok('create_application', {
      company: ' Globex ',
      position: 'Engineer',
      appliedOn: '2026-02-01',
      salary: 20000,
      workModes: ['remote', 'remote'],
    });
    expect(created).toMatchObject({
      company: 'Globex',
      status: 'no_response',
      engagement: 'medium',
      salary: 20000,
      workModes: ['remote'],
      notes: '',
    });
    const list = await t.call(alice, 'GET', '/applications');
    const { items } = (await list.json()) as { items: Json[] };
    expect(items.map((item) => item.id)).toContain(created.id);
    const bad = await callTool(client, 'create_application', {
      company: 'X',
      position: 'Y',
      appliedOn: '2026-02-30',
    });
    expect(bad.isError).toBe(true);
  });

  it('update_application changes only the given fields and bumps updatedAt', async () => {
    const app = await newApp();
    const before = await details(alice, app.id);
    await tick();
    const updated = await ok('update_application', {
      applicationId: app.id,
      changes: { status: 'in_progress' },
    });
    expect(updated).toMatchObject({
      status: 'in_progress',
      company: 'Acme Corp',
      position: 'Backend Developer',
    });
    expect(Date.parse(String(updated.updatedAt))).toBeGreaterThan(
      Date.parse(before.updatedAt),
    );
  });

  it('update_application with empty changes or an unknown field (userId) is an input error and nothing changes', async () => {
    const app = await newApp();
    const before = await details(alice, app.id);
    for (const changes of [{}, { userId: t.users.bob.id }, { id: bobsId }]) {
      const result = await callTool(client, 'update_application', {
        applicationId: app.id,
        changes,
      });
      expect(result.isError).toBe(true);
    }
    const extra = await callTool(client, 'update_application', {
      applicationId: app.id,
      userId: t.users.bob.id,
      changes: { notes: 'x' },
    });
    expect(extra.isError).toBe(true);
    expect(await details(alice, app.id)).toEqual(before);
  });

  it("add_history_entry and update_history_entry bump the application's updatedAt", async () => {
    const app = await newApp();
    const t0 = (await details(alice, app.id)).updatedAt;
    await tick();
    const entry = await ok('add_history_entry', {
      applicationId: app.id,
      entry: { occurredOn: '2026-01-10', content: 'Phone screen' },
    });
    const t1 = (await details(alice, app.id)).updatedAt;
    expect(Date.parse(t1)).toBeGreaterThan(Date.parse(t0));
    await tick();
    const changed = await ok('update_history_entry', {
      applicationId: app.id,
      entryId: entry.id,
      changes: { content: 'Technical interview' },
    });
    expect(changed).toMatchObject({
      content: 'Technical interview',
      occurredOn: '2026-01-10',
    });
    const after = await details(alice, app.id);
    expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(t1));
    expect(after.history).toHaveLength(1);
  });

  it('add_link and update_link work, and a javascript: link is a tool error', async () => {
    const app = await newApp();
    const link = await ok('add_link', {
      applicationId: app.id,
      link: { label: 'Offer', url: 'https://acme.example.com/jobs/1' },
    });
    const changed = await ok('update_link', {
      applicationId: app.id,
      linkId: link.id,
      changes: { label: 'Posting' },
    });
    expect(changed).toMatchObject({
      label: 'Posting',
      url: 'https://acme.example.com/jobs/1',
    });
    for (const url of ['javascript:alert(1)', 'data:text/html,x']) {
      const bad = await callTool(client, 'add_link', {
        applicationId: app.id,
        link: { label: 'Bad', url },
      });
      expect(bad.isError).toBe(true);
    }
    const badUpdate = await callTool(client, 'update_link', {
      applicationId: app.id,
      linkId: link.id,
      changes: { url: 'javascript:alert(1)' },
    });
    expect(badUpdate.isError).toBe(true);
    expect((await details(alice, app.id)).links).toHaveLength(1);
  });

  it("alice's key cannot update, add history, links or files to bob's application", async () => {
    const before = await details(bob, bobsId);
    const pdf = pdfBytes().toString('base64');
    const attempts: [string, Record<string, unknown>][] = [
      [
        'update_application',
        { applicationId: bobsId, changes: { status: 'rejected' } },
      ],
      [
        'add_history_entry',
        {
          applicationId: bobsId,
          entry: { occurredOn: '2026-01-10', content: 'x' },
        },
      ],
      [
        'add_link',
        {
          applicationId: bobsId,
          link: { label: 'x', url: 'https://example.com' },
        },
      ],
      [
        'add_file',
        { applicationId: bobsId, fileName: 'cv.pdf', contentBase64: pdf },
      ],
    ];
    for (const [name, args] of attempts) {
      const result = await callTool(client, name, args);
      expect(result.isError, name).toBe(true);
      expect(result.text, name).toMatch(/not found/i);
    }
    expect(await details(bob, bobsId)).toEqual(before);
  });

  it("alice's key cannot update bob's history entry or link", async () => {
    const entry = await t.call(bob, 'POST', `/applications/${bobsId}/history`, {
      occurredOn: '2026-03-02',
      content: 'Call',
    });
    const link = await t.call(bob, 'POST', `/applications/${bobsId}/links`, {
      label: 'Post',
      url: 'https://example.com/job',
    });
    const entryId = ((await entry.json()) as Json).id;
    const linkId = ((await link.json()) as Json).id;
    const before = await details(bob, bobsId);
    const attempts: [string, Record<string, unknown>][] = [
      [
        'update_history_entry',
        { applicationId: bobsId, entryId, changes: { content: 'Hacked' } },
      ],
      [
        'update_link',
        { applicationId: bobsId, linkId, changes: { label: 'Hacked' } },
      ],
    ];
    for (const [name, args] of attempts) {
      const result = await callTool(client, name, args);
      expect(result.isError, name).toBe(true);
      expect(result.text, name).toMatch(/not found/i);
    }
    expect(await details(bob, bobsId)).toEqual(before);
  });
});
