import type { Client } from '@modelcontextprotocol/client';
import type { ApplicationsTestApp } from '../applications-test-app.testing.js';
import {
  callTool,
  pdfBytes,
  startMcpWriteKit,
  type McpWriteKit,
} from './mcp-write-kit.testing.js';

describe('MCP add_file', () => {
  let kit: McpWriteKit;
  let t: ApplicationsTestApp;
  let client: Client;
  let alice: string;
  let details: McpWriteKit['details'];
  let ok: McpWriteKit['ok'];
  let newApp: McpWriteKit['newApp'];

  beforeAll(async () => {
    kit = await startMcpWriteKit();
    ({ t, client, alice, details, ok, newApp } = kit);
  });

  afterAll(() => kit.close());

  it('add_file stores a PDF that downloads byte-identical with the session', async () => {
    const app = await newApp();
    const pdf = pdfBytes();
    const file = await ok('add_file', {
      applicationId: app.id,
      fileName: 'cv.pdf',
      contentBase64: pdf.toString('base64'),
    });
    expect(file).toMatchObject({
      fileName: 'cv.pdf',
      contentType: 'application/pdf',
      sizeBytes: pdf.length,
    });
    expect(file).not.toHaveProperty('storageKey');
    const download = await t.call(
      alice,
      'GET',
      `/applications/${app.id}/files/${file.id}`,
    );
    expect(download.status).toBe(200);
    expect(Buffer.from(await download.arrayBuffer()).equals(pdf)).toBe(true);
  });

  it('add_file of a 9.9 MB PDF succeeds over HTTP', async () => {
    const app = await newApp();
    const pdf = pdfBytes(9_900_000);
    const file = await ok('add_file', {
      applicationId: app.id,
      fileName: 'big.pdf',
      contentBase64: pdf.toString('base64'),
    });
    expect(file.sizeBytes).toBe(pdf.length);
  });

  it('add_file rejects HTML named cv.pdf, 10 MB + 1 byte, a data: URL and whitespace base64; nothing is stored', async () => {
    const app = await newApp();
    const pdf = pdfBytes().toString('base64');
    const cases = [
      Buffer.from('<html><body>hi</body></html>').toString('base64'),
      pdfBytes(10 * 1024 * 1024 + 1).toString('base64'),
      `data:application/pdf;base64,${pdf}`,
      `${pdf.slice(0, 8)}\n${pdf.slice(8)}`,
      `${pdf.slice(0, 8)} ${pdf.slice(8)}`,
    ];
    for (const contentBase64 of cases) {
      const result = await callTool(client, 'add_file', {
        applicationId: app.id,
        fileName: 'cv.pdf',
        contentBase64,
      });
      expect(result.isError).toBe(true);
    }
    const blankName = await callTool(client, 'add_file', {
      applicationId: app.id,
      fileName: '  ',
      contentBase64: pdf,
    });
    expect(blankName.isError).toBe(true);
    expect((await details(alice, app.id)).files).toHaveLength(0);
  });
});
