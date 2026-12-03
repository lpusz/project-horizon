import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';

type Json = Record<string, unknown> & { id: string };

describe('LinksController', () => {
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
    const res = await t.call(alice, 'POST', '/applications', {
      company: 'Acme Corp',
      position: 'Backend Developer',
      appliedOn: '2026-01-05',
    });
    path = `/applications/${((await res.json()) as Json).id}`;
  });

  const link = { label: 'Recording', url: 'https://example.com/recording' };
  const add = (cookie: string | undefined, body: unknown = link) =>
    t.call(cookie, 'POST', `${path}/links`, body);

  it('answers 401 without a session', async () => {
    expect((await add(undefined)).status).toBe(401);
  });

  it('adds a link and returns it with the application', async () => {
    const res = await add(alice);
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject(link);
    const details = (await (await t.call(alice, 'GET', path)).json()) as {
      links: Json[];
    };
    expect(details.links).toHaveLength(1);
  });

  it.each([
    ['a javascript: url', { ...link, url: 'javascript:alert(1)' }],
    ['a data: url', { ...link, url: 'data:text/html,<script>1</script>' }],
    ['an ftp url', { ...link, url: 'ftp://example.com/file' }],
    ['a blank label', { ...link, label: ' ' }],
    ['a missing url', { label: 'x' }],
    ['an extra field', { ...link, userId: 'x' }],
  ])('answers 400 for %s', async (_label, body) => {
    expect((await add(alice, body)).status).toBe(400);
  });

  it('updates and deletes a link', async () => {
    const created = (await (await add(alice)).json()) as Json;
    const linkPath = `${path}/links/${created.id}`;
    const patched = await t.call(alice, 'PATCH', linkPath, {
      label: 'Renamed',
    });
    expect(patched.status).toBe(200);
    expect(await patched.json()).toMatchObject({
      label: 'Renamed',
      url: link.url,
    });
    expect(
      (await t.call(alice, 'PATCH', linkPath, { url: 'javascript:1' })).status,
    ).toBe(400);
    expect((await t.call(alice, 'DELETE', linkPath)).status).toBe(204);
    expect((await t.call(alice, 'DELETE', linkPath)).status).toBe(404);
  });

  it("answers 404 for another user's application and link", async () => {
    const created = (await (await add(alice)).json()) as Json;
    const linkPath = `${path}/links/${created.id}`;
    expect((await add(bob)).status).toBe(404);
    expect((await t.call(bob, 'PATCH', linkPath, { label: 'x' })).status).toBe(
      404,
    );
    expect((await t.call(bob, 'DELETE', linkPath)).status).toBe(404);
  });
});
