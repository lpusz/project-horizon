import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';
import type { UserFilesResponse } from '../applications.types.js';

type Json = Record<string, unknown> & { id: string };

const pdf = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
);
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
  'base64',
);

describe('UserFilesController', () => {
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

  beforeEach(async () => {
    t.disk.clear();
    // Clean up existing applications for both users between tests.
    for (const cookie of [alice, bob]) {
      const list = (await (
        await t.call(cookie, 'GET', '/applications')
      ).json()) as { items: Json[] };
      for (const app of list.items) {
        await t.call(cookie, 'DELETE', `/applications/${app.id}`);
      }
    }
  });

  const createApp = async (
    cookie: string,
    body: {
      company: string;
      position: string;
      appliedOn: string;
      status?: string;
    },
  ): Promise<string> => {
    const res = await t.call(cookie, 'POST', '/applications', body);
    return ((await res.json()) as Json).id;
  };

  const uploadFile = async (
    cookie: string,
    applicationId: string,
    bytes: Buffer,
    name: string,
    type: string,
  ): Promise<Json> => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(bytes)], { type }), name);
    const res = await fetch(`${t.base}/applications/${applicationId}/files`, {
      method: 'POST',
      headers: { cookie },
      body: form,
    });
    expect(res.status).toBe(201);
    return (await res.json()) as Json;
  };

  it('answers 401 without a session', async () => {
    const res = await t.call(undefined, 'GET', '/applications/files');
    expect(res.status).toBe(401);
  });

  it('answers 400 for invalid type, sort, or unknown query parameters', async () => {
    expect(
      (await t.call(alice, 'GET', '/applications/files?type=video')).status,
    ).toBe(400);
    expect(
      (await t.call(alice, 'GET', '/applications/files?sort=sizeBytes')).status,
    ).toBe(400);
    expect(
      (await t.call(alice, 'GET', '/applications/files?order=random')).status,
    ).toBe(400);
    expect(
      (await t.call(alice, 'GET', '/applications/files?extra=1')).status,
    ).toBe(400);
    expect(
      (await t.call(alice, 'GET', `/applications/files?q=${'a'.repeat(101)}`))
        .status,
    ).toBe(400);
  });

  it('returns only the signed-in user files with parent context and without storageKey or userId', async () => {
    const acmeId = await createApp(alice, {
      company: 'Acme Corp',
      position: 'Staff Engineer',
      appliedOn: '2026-02-10',
      status: 'in_progress',
    });
    const bobAppId = await createApp(bob, {
      company: 'Secret Inc',
      position: 'Architect',
      appliedOn: '2026-02-11',
    });

    const uploaded = await uploadFile(
      alice,
      acmeId,
      pdf,
      'cv-acme.pdf',
      'application/pdf',
    );
    await uploadFile(bob, bobAppId, pdf, 'bob-cv.pdf', 'application/pdf');

    const res = await t.call(alice, 'GET', '/applications/files');
    expect(res.status).toBe(200);
    const body = (await res.json()) as UserFilesResponse;

    expect(body.totalCount).toBe(1);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      id: uploaded.id,
      fileName: 'cv-acme.pdf',
      contentType: 'application/pdf',
      sizeBytes: pdf.length,
      applicationId: acmeId,
      company: 'Acme Corp',
      position: 'Staff Engineer',
      appliedOn: '2026-02-10',
      applicationStatus: 'in_progress',
    });
    expect(body.items[0]).not.toHaveProperty('storageKey');
    expect(body.items[0]).not.toHaveProperty('userId');
  });

  it('filters by q across fileName, company, and position and filters by type', async () => {
    const acmeId = await createApp(alice, {
      company: 'Acme_Labs',
      position: 'Backend Engineer',
      appliedOn: '2026-01-10',
    });
    const globexId = await createApp(alice, {
      company: 'Globex',
      position: 'Product Designer',
      appliedOn: '2026-02-20',
    });

    await uploadFile(alice, acmeId, pdf, 'cv-backend.pdf', 'application/pdf');
    await uploadFile(alice, globexId, png, 'portfolio-shot.png', 'image/png');

    const byFile = (await (
      await t.call(alice, 'GET', '/applications/files?q=portfolio')
    ).json()) as UserFilesResponse;
    expect(byFile.totalCount).toBe(2);
    expect(byFile.items.map((f) => f.fileName)).toEqual(['portfolio-shot.png']);

    const byCompany = (await (
      await t.call(alice, 'GET', '/applications/files?q=acme_labs')
    ).json()) as UserFilesResponse;
    expect(byCompany.items.map((f) => f.fileName)).toEqual(['cv-backend.pdf']);

    // Underscore must be escaped, not treated as a wildcard.
    const wildcardAttempt = (await (
      await t.call(alice, 'GET', '/applications/files?q=acmeXlabs')
    ).json()) as UserFilesResponse;
    expect(wildcardAttempt.items).toEqual([]);

    const byPosition = (await (
      await t.call(alice, 'GET', '/applications/files?q=designer')
    ).json()) as UserFilesResponse;
    expect(byPosition.items.map((f) => f.fileName)).toEqual([
      'portfolio-shot.png',
    ]);

    const onlyPdf = (await (
      await t.call(alice, 'GET', '/applications/files?type=pdf')
    ).json()) as UserFilesResponse;
    expect(onlyPdf.items.map((f) => f.fileName)).toEqual(['cv-backend.pdf']);

    const onlyImage = (await (
      await t.call(alice, 'GET', '/applications/files?type=image')
    ).json()) as UserFilesResponse;
    expect(onlyImage.items.map((f) => f.fileName)).toEqual([
      'portfolio-shot.png',
    ]);

    const onlyDocs = (await (
      await t.call(alice, 'GET', '/applications/files?type=document')
    ).json()) as UserFilesResponse;
    expect(onlyDocs.items).toEqual([]);

    const pdfAndImage = (await (
      await t.call(alice, 'GET', '/applications/files?type=pdf&type=image')
    ).json()) as UserFilesResponse;
    expect(pdfAndImage.items.map((f) => f.fileName).sort()).toEqual([
      'cv-backend.pdf',
      'portfolio-shot.png',
    ]);
  });

  it('sorts by appliedOn in descending and ascending order', async () => {
    const olderApp = await createApp(alice, {
      company: 'Older Co',
      position: 'Dev',
      appliedOn: '2025-12-01',
    });
    const newerApp = await createApp(alice, {
      company: 'Newer Co',
      position: 'Dev',
      appliedOn: '2026-03-15',
    });

    await uploadFile(
      alice,
      newerApp,
      pdf,
      'first-uploaded.pdf',
      'application/pdf',
    );
    await uploadFile(
      alice,
      olderApp,
      pdf,
      'second-uploaded.pdf',
      'application/pdf',
    );

    const byAppliedDesc = (await (
      await t.call(alice, 'GET', '/applications/files?sort=appliedOn')
    ).json()) as UserFilesResponse;
    expect(byAppliedDesc.items.map((f) => f.fileName)).toEqual([
      'first-uploaded.pdf',
      'second-uploaded.pdf',
    ]);

    const byAppliedAsc = (await (
      await t.call(alice, 'GET', '/applications/files?sort=appliedOn&order=asc')
    ).json()) as UserFilesResponse;
    expect(byAppliedAsc.items.map((f) => f.fileName)).toEqual([
      'second-uploaded.pdf',
      'first-uploaded.pdf',
    ]);
  });
});
