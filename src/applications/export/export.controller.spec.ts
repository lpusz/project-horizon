import { crc32, inflateRawSync } from 'node:zlib';
import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';
import type { ExportData, ExportManifest } from './export.types.js';

type Json = Record<string, unknown> & { id: string };

const pdfA = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Title (CV A) >>\nendobj\n%%EOF\n',
);
const pdfB = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Title (CV B) >>\nendobj\n%%EOF\n',
);
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
  'base64',
);

// Minimal ZIP central-directory reader that also validates every entry's CRC-32.
function readZip(archive: Buffer): Map<string, Buffer> {
  const eocdOffset = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  expect(eocdOffset).toBeGreaterThanOrEqual(0);
  const entryCount = archive.readUInt16LE(eocdOffset + 10);
  let pos = archive.readUInt32LE(eocdOffset + 16);
  const files = new Map<string, Buffer>();

  for (let i = 0; i < entryCount; i += 1) {
    expect(archive.readUInt32LE(pos)).toBe(0x02014b50);
    const method = archive.readUInt16LE(pos + 10);
    const expectedCrc = archive.readUInt32LE(pos + 16);
    const compressedSize = archive.readUInt32LE(pos + 20);
    const uncompressedSize = archive.readUInt32LE(pos + 24);
    const nameLen = archive.readUInt16LE(pos + 28);
    const extraLen = archive.readUInt16LE(pos + 30);
    const commentLen = archive.readUInt16LE(pos + 32);
    const localOffset = archive.readUInt32LE(pos + 42);
    const name = archive
      .subarray(pos + 46, pos + 46 + nameLen)
      .toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    expect(archive.readUInt32LE(localOffset)).toBe(0x04034b50);
    const localNameLen = archive.readUInt16LE(localOffset + 26);
    const localExtraLen = archive.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const raw = archive.subarray(dataStart, dataStart + compressedSize);
    const content = method === 8 ? inflateRawSync(raw) : Buffer.from(raw);

    expect(content.length).toBe(uncompressedSize);
    expect(crc32(content) >>> 0).toBe(expectedCrc);
    files.set(name, content);
  }
  return files;
}

describe('ExportController', () => {
  let t: ApplicationsTestApp;
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    t = await startApplicationsApp();
    alice = await t.login('alice');
    bob = await t.login('bob');
  });

  afterAll(async () => {
    await t.close();
  });

  const upload = (
    cookie: string,
    appId: string,
    bytes: Buffer,
    name: string,
    type = 'application/pdf',
  ) => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(bytes)], { type }), name);
    return fetch(`${t.base}/applications/${appId}/files`, {
      method: 'POST',
      headers: { cookie },
      body: form,
    });
  };

  it('answers 401 without a session', async () => {
    expect((await t.call(undefined, 'GET', '/export')).status).toBe(401);
  });

  it('answers 401 when called with an API key instead of a browser session', async () => {
    const apiKey = await t.createApiKey(alice, 'Export test key');
    const res = await t.call(undefined, 'GET', '/export', undefined, {
      authorization: `Bearer ${apiKey}`,
    });
    expect(res.status).toBe(401);
  });

  it('produces a valid empty archive when the user has no applications', async () => {
    const res = await t.call(bob, 'GET', '/export');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/zip');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('content-disposition')).toMatch(
      /^attachment; filename="horizon-backup-\d{4}-\d{2}-\d{2}-\d{4}\.zip"/,
    );

    const zip = readZip(Buffer.from(await res.arrayBuffer()));
    expect([...zip.keys()].sort()).toEqual([
      'README.txt',
      'applications.csv',
      'data.json',
      'manifest.json',
    ]);

    const manifest = JSON.parse(
      zip.get('manifest.json')!.toString('utf8'),
    ) as ExportManifest;
    expect(manifest.format).toBe('horizon-backup');
    expect(manifest.schemaVersion).toBe('1.0');
    expect(manifest.counts).toEqual({
      applications: 0,
      historyEntries: 0,
      links: 0,
      files: 0,
    });

    const data = JSON.parse(
      zip.get('data.json')!.toString('utf8'),
    ) as ExportData;
    expect(data.applications).toEqual([]);
    expect(
      zip.get('applications.csv')!.toString('utf8').startsWith('\uFEFF'),
    ).toBe(true);
  });

  it('exports all user records, deduplicates attachments, isolates users, and leaks no account data', async () => {
    const appRes = await t.call(alice, 'POST', '/applications', {
      company: 'Żółć & Spółka',
      position: 'Lead / Architect (Łódź)',
      appliedOn: '2026-03-10',
      status: 'in_progress',
      engagement: 'high',
      positionCategory: 'manager',
      salary: 32000,
      employmentTypes: ['b2b', 'uop'],
      workModes: ['remote'],
      jobUrl: 'https://example.com/roles/lead',
      jobDescription: 'Full **Markdown** description',
      notes: 'Great team',
    });
    const aliceApp = (await appRes.json()) as Json;

    await t.call(alice, 'POST', `/applications/${aliceApp.id}/history`, {
      occurredOn: '2026-03-12',
      content: 'Intro call with CTO',
    });
    await t.call(alice, 'POST', `/applications/${aliceApp.id}/links`, {
      label: 'Company handbook',
      url: 'https://example.com/handbook',
    });
    await upload(alice, aliceApp.id, pdfA, 'cv.pdf');
    await upload(alice, aliceApp.id, pdfB, 'cv.pdf');
    await upload(alice, aliceApp.id, png, 'diagram.png', 'image/png');

    // Create Bob's data to verify strict per-user isolation.
    const bobAppRes = await t.call(bob, 'POST', '/applications', {
      company: 'Bob Secret Corp',
      position: 'Top Secret Role',
      appliedOn: '2026-03-11',
    });
    const bobApp = (await bobAppRes.json()) as Json;
    await upload(bob, bobApp.id, pdfA, 'bob-secret.pdf');

    const res = await t.call(alice, 'GET', '/export');
    expect(res.status).toBe(200);
    const zip = readZip(Buffer.from(await res.arrayBuffer()));

    const manifest = JSON.parse(
      zip.get('manifest.json')!.toString('utf8'),
    ) as ExportManifest;
    expect(manifest.counts).toEqual({
      applications: 1,
      historyEntries: 1,
      links: 1,
      files: 3,
    });

    const data = JSON.parse(
      zip.get('data.json')!.toString('utf8'),
    ) as ExportData;
    expect(data.applications).toHaveLength(1);
    const exported = data.applications[0]!;
    expect(exported).toMatchObject({
      id: aliceApp.id,
      company: 'Żółć & Spółka',
      position: 'Lead / Architect (Łódź)',
      appliedOn: '2026-03-10',
      status: 'in_progress',
      engagement: 'high',
      positionCategory: 'manager',
      salary: 32000,
      employmentTypes: ['b2b', 'uop'],
      workModes: ['remote'],
      jobUrl: 'https://example.com/roles/lead',
      jobDescription: 'Full **Markdown** description',
      notes: 'Great team',
    });
    expect(exported.reachedProcessAt).toEqual(expect.any(String));
    expect(zip.get('applications.csv')!.toString('utf8')).toContain(
      exported.reachedProcessAt!,
    );
    expect(exported.history).toHaveLength(1);
    expect(exported.history[0]?.content).toBe('Intro call with CTO');
    expect(exported.links).toHaveLength(1);
    expect(exported.links[0]?.label).toBe('Company handbook');
    expect(exported.files).toHaveLength(3);

    const paths = exported.files.map((f) => f.archivePath);
    const folder = `attachments/2026-03-10-zolc-spolka-lead-architect-lodz-${aliceApp.id.slice(0, 8)}`;
    expect(paths).toEqual([
      `${folder}/cv.pdf`,
      `${folder}/cv-2.pdf`,
      `${folder}/diagram.png`,
    ]);
    expect(zip.get(`${folder}/cv.pdf`)?.equals(pdfA)).toBe(true);
    expect(zip.get(`${folder}/cv-2.pdf`)?.equals(pdfB)).toBe(true);
    expect(zip.get(`${folder}/diagram.png`)?.equals(png)).toBe(true);

    // Confirm zero account/auth leakage and zero cross-user leakage across all text entries.
    const allText = [
      zip.get('manifest.json')!.toString('utf8'),
      zip.get('data.json')!.toString('utf8'),
      zip.get('applications.csv')!.toString('utf8'),
      zip.get('README.txt')!.toString('utf8'),
    ].join('\n');

    expect(allText).not.toContain('alice@example.com');
    expect(allText).not.toContain(t.users.alice.id);
    expect(allText).not.toContain('storageKey');
    expect(allText).not.toContain('userId');
    expect(allText).not.toContain('Bob Secret Corp');
    expect(allText).not.toContain('bob-secret.pdf');
    expect([...zip.keys()].some((name) => name.includes('bob-secret'))).toBe(
      false,
    );
  });

  it('skips missing attachment blobs gracefully without failing the export', async () => {
    const appRes = await t.call(bob, 'POST', '/applications', {
      company: 'Missing Blob Co',
      position: 'SRE',
      appliedOn: '2026-04-01',
    });
    const app = (await appRes.json()) as Json;
    await upload(bob, app.id, pdfA, 'orphan.pdf');
    t.disk.clear();

    const res = await t.call(bob, 'GET', '/export');
    expect(res.status).toBe(200);
    const zip = readZip(Buffer.from(await res.arrayBuffer()));
    const data = JSON.parse(
      zip.get('data.json')!.toString('utf8'),
    ) as ExportData;
    const target = data.applications.find((a) => a.id === app.id);
    expect(target?.files).toHaveLength(1);
    expect(target?.files[0]?.archivePath).toBeNull();
  });
});
