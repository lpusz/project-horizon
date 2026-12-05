import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';
import {
  docxFixture as docx,
  jpegFixture as jpeg,
  odtFixture as odt,
  pdfFixture as pdf,
  pngFixture as png,
  webpFixture as webp,
} from './file-fixtures.testing.js';
import { MAX_FILE_BYTES } from './upload.config.js';

type Json = Record<string, unknown> & { id: string };

describe('FilesController', () => {
  let t: ApplicationsTestApp;
  let alice: string;
  let bob: string;
  let path: string;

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
    const res = await t.call(alice, 'POST', '/applications', {
      company: 'Acme Corp',
      position: 'Backend Developer',
      appliedOn: '2026-01-05',
    });
    path = `/applications/${((await res.json()) as Json).id}`;
  });

  const upload = (
    cookie: string | undefined,
    bytes: Buffer | Uint8Array,
    name = 'cv.pdf',
    type = 'application/pdf',
    field = 'file',
  ) => {
    const form = new FormData();
    form.append(field, new Blob([new Uint8Array(bytes)], { type }), name);
    return fetch(`${t.base}${path}/files`, {
      method: 'POST',
      headers: cookie ? { cookie } : {},
      body: form,
    });
  };

  it('answers 401 without a session', async () => {
    expect((await upload(undefined, pdf)).status).toBe(401);
  });

  it('stores the type detected from the content, not the declared one', async () => {
    const res = await upload(alice, pdf, 'cv.pdf', 'application/octet-stream');
    expect(res.status).toBe(201);
    const file = (await res.json()) as Json;
    expect(file.contentType).toBe('application/pdf');

    const download = await t.call(alice, 'GET', `${path}/files/${file.id}`);
    expect(download.headers.get('content-type')).toContain('application/pdf');
  });

  it('uploads a PDF and downloads identical bytes as an attachment', async () => {
    const res = await upload(alice, pdf, 'CV Łukasz.pdf');
    expect(res.status).toBe(201);
    const file = (await res.json()) as Json;
    expect(file).toMatchObject({
      fileName: 'CV Łukasz.pdf',
      contentType: 'application/pdf',
      sizeBytes: pdf.length,
    });
    expect(file).not.toHaveProperty('storageKey');

    const download = await t.call(alice, 'GET', `${path}/files/${file.id}`);
    expect(download.status).toBe(200);
    expect(download.headers.get('content-type')).toContain('application/pdf');
    expect(download.headers.get('content-disposition')).toContain(
      'attachment;',
    );
    expect(download.headers.get('content-disposition')).toContain(
      'CV%20%C5%81ukasz.pdf',
    );
    expect(download.headers.get('x-content-type-options')).toBe('nosniff');
    expect(Buffer.from(await download.arrayBuffer()).equals(pdf)).toBe(true);

    const details = (await (await t.call(alice, 'GET', path)).json()) as {
      files: Json[];
    };
    expect(details.files.map((f) => f.id)).toEqual([file.id]);
  });

  it('serves a PDF inline when disposition=inline is requested, preserving UTF-8 filename', async () => {
    const res = await upload(alice, pdf, 'CV — Łukasz (2026).pdf');
    const file = (await res.json()) as Json;

    const preview = await t.call(
      alice,
      'GET',
      `${path}/files/${file.id}?disposition=inline`,
    );
    expect(preview.status).toBe(200);
    expect(preview.headers.get('content-type')).toContain('application/pdf');
    const disposition = preview.headers.get('content-disposition') ?? '';
    expect(disposition).toMatch(/^inline;/);
    expect(disposition).toContain(
      "filename*=UTF-8''CV%20%E2%80%94%20%C5%81ukasz%20%282026%29.pdf",
    );
    expect(Buffer.from(await preview.arrayBuffer()).equals(pdf)).toBe(true);
  });

  it.each([
    ['PNG', png, 'scan.png', 'image/png'],
    ['JPEG', jpeg, 'photo.jpg', 'image/jpeg'],
    ['WebP', webp, 'shot.webp', 'image/webp'],
  ])(
    'serves %s inline when disposition=inline is requested',
    async (_label, bytes, fileName, mime) => {
      const res = await upload(alice, bytes, fileName, mime);
      expect(res.status).toBe(201);
      const file = (await res.json()) as Json;

      const preview = await t.call(
        alice,
        'GET',
        `${path}/files/${file.id}?disposition=inline`,
      );
      expect(preview.status).toBe(200);
      expect(preview.headers.get('content-type')).toContain(mime);
      expect(preview.headers.get('content-disposition')).toMatch(/^inline;/);
    },
  );

  it.each([
    [
      'DOCX',
      docx,
      'cv.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    ['ODT', odt, 'cv.odt', 'application/vnd.oasis.opendocument.text'],
  ])(
    'forces attachment disposition for %s even when disposition=inline is requested',
    async (_label, bytes, fileName, mime) => {
      const res = await upload(alice, bytes, fileName, mime);
      expect(res.status).toBe(201);
      const file = (await res.json()) as Json;

      const preview = await t.call(
        alice,
        'GET',
        `${path}/files/${file.id}?disposition=inline`,
      );
      expect(preview.status).toBe(200);
      expect(preview.headers.get('content-type')).toContain(mime);
      expect(preview.headers.get('content-disposition')).toMatch(
        /^attachment;/,
      );
    },
  );

  it('answers 400 for an invalid disposition or unknown query parameter', async () => {
    const file = (await (await upload(alice, pdf)).json()) as Json;
    expect(
      (
        await t.call(
          alice,
          'GET',
          `${path}/files/${file.id}?disposition=embedded`,
        )
      ).status,
    ).toBe(400);
    expect(
      (await t.call(alice, 'GET', `${path}/files/${file.id}?extra=1`)).status,
    ).toBe(400);
  });

  it('answers 401 when requesting inline preview without a session', async () => {
    const file = (await (await upload(alice, pdf)).json()) as Json;
    expect(
      (
        await t.call(
          undefined,
          'GET',
          `${path}/files/${file.id}?disposition=inline`,
        )
      ).status,
    ).toBe(401);
  });

  it('accepts a PNG image', async () => {
    expect((await upload(alice, png, 'scan.png', 'image/png')).status).toBe(
      201,
    );
  });

  it('answers 400 for an HTML file renamed to .pdf and stores nothing', async () => {
    const html = Buffer.from('<html><script>alert(1)</script></html>');
    expect(
      (await upload(alice, html, 'cv.pdf', 'application/pdf')).status,
    ).toBe(400);
    expect((await upload(alice, html, 'cv.pdf', 'text/html')).status).toBe(400);
    expect(t.disk.keys()).toEqual([]);
  });

  it('answers 400 when the file part is missing or misnamed', async () => {
    expect(
      (await upload(alice, pdf, 'cv.pdf', 'application/pdf', 'document'))
        .status,
    ).toBe(400);
  });

  it('answers 413 for a file over the size limit and stores nothing', async () => {
    const big = Buffer.alloc(MAX_FILE_BYTES + 1);
    pdf.copy(big);
    expect((await upload(alice, big)).status).toBe(413);
    expect(t.disk.keys()).toEqual([]);
  });

  it("answers 404 for uploading to another user's application and stores nothing", async () => {
    expect((await upload(bob, pdf)).status).toBe(404);
    expect(t.disk.keys()).toEqual([]);
  });

  it("answers 404 for downloading, previewing, or deleting another user's file", async () => {
    const file = (await (await upload(alice, pdf)).json()) as Json;
    const filePath = `${path}/files/${file.id}`;
    expect((await t.call(bob, 'GET', filePath)).status).toBe(404);
    expect(
      (await t.call(bob, 'GET', `${filePath}?disposition=inline`)).status,
    ).toBe(404);
    expect((await t.call(bob, 'DELETE', filePath)).status).toBe(404);
    expect(t.disk.keys()).toHaveLength(1);
  });

  it('answers 400 for a malformed id', async () => {
    expect((await t.call(alice, 'GET', `${path}/files/nope`)).status).toBe(400);
  });

  it('deleting a file removes the stored object', async () => {
    const file = (await (await upload(alice, pdf)).json()) as Json;
    expect(t.disk.keys()).toHaveLength(1);
    expect(
      (await t.call(alice, 'DELETE', `${path}/files/${file.id}`)).status,
    ).toBe(204);
    expect(t.disk.keys()).toEqual([]);
    expect(
      (await t.call(alice, 'GET', `${path}/files/${file.id}`)).status,
    ).toBe(404);
  });

  it("deleting an application removes its files from storage but not other users' files", async () => {
    await upload(alice, pdf);
    const other = await t.call(bob, 'POST', '/applications', {
      company: 'Globex',
      position: 'Engineer',
      appliedOn: '2026-01-05',
    });
    const otherPath = `/applications/${((await other.json()) as Json).id}`;
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }),
      'other.pdf',
    );
    await fetch(`${t.base}${otherPath}/files`, {
      method: 'POST',
      headers: { cookie: bob },
      body: form,
    });
    expect(t.disk.keys()).toHaveLength(2);

    expect((await t.call(alice, 'DELETE', path)).status).toBe(204);
    expect(t.disk.keys()).toHaveLength(1);
  });
});
