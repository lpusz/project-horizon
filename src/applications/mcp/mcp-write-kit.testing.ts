import type { Client } from '@modelcontextprotocol/client';
import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';

export type Json = Record<string, unknown> & { id: string };
type Details = Json & {
  updatedAt: string;
  history: Json[];
  links: Json[];
  files: Json[];
};

export async function callTool(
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

const PDF_HEAD = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n';
// A valid PDF header followed by padding, so the size is exact and the type check still passes.
export const pdfBytes = (size = 0): Buffer =>
  Buffer.concat([
    Buffer.from(PDF_HEAD),
    Buffer.alloc(Math.max(0, size - PDF_HEAD.length), 0x20),
  ]);

// updatedAt has millisecond precision: make sure a later write is visibly later.
export const tick = () => new Promise((resolve) => setTimeout(resolve, 15));

// Alice (with an API key and an open MCP client) and Bob (owner of one application), over real HTTP.
export type McpWriteKit = {
  t: ApplicationsTestApp;
  alice: string;
  bob: string;
  bobsId: string;
  client: Client;
  details: (cookie: string, id: string) => Promise<Details>;
  ok: (name: string, args: Record<string, unknown>) => Promise<Json>;
  newApp: () => Promise<Json>;
  close: () => Promise<void>;
};

export async function startMcpWriteKit(): Promise<McpWriteKit> {
  const t = await startApplicationsApp();
  const alice = await t.login('alice');
  const bob = await t.login('bob');
  const res = await t.call(bob, 'POST', '/applications', {
    company: 'Initech',
    position: 'Tester',
    appliedOn: '2026-03-01',
  });
  const bobsId = ((await res.json()) as Json).id;
  const client = await t.connectMcp(await t.createApiKey(alice));

  const ok: McpWriteKit['ok'] = async (name, args) => {
    const result = await callTool(client, name, args);
    expect(result.text.slice(0, 200)).toMatch(/^\{/);
    expect(result.isError).toBe(false);
    return JSON.parse(result.text) as Json;
  };
  return {
    t,
    alice,
    bob,
    bobsId,
    client,
    ok,
    details: async (cookie, id) => {
      const got = await t.call(cookie, 'GET', `/applications/${id}`);
      expect(got.status).toBe(200);
      return (await got.json()) as Details;
    },
    newApp: () =>
      ok('create_application', {
        company: 'Acme Corp',
        position: 'Backend Developer',
        appliedOn: '2026-01-05',
      }),
    close: async () => {
      await client.close();
      await t.close();
    },
  };
}
