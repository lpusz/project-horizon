import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';

type Json = Record<string, unknown> & { id: string };

describe('HistoryController', () => {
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

  const entry = { occurredOn: '2026-01-06', content: '**Screening** call' };
  const add = (cookie: string | undefined, body: unknown = entry) =>
    t.call(cookie, 'POST', `${path}/history`, body);

  it('answers 401 without a session', async () => {
    expect((await add(undefined)).status).toBe(401);
  });

  it('adds an entry and shows it, with a refreshed updatedAt, in the application', async () => {
    const before = (await (await t.call(alice, 'GET', path)).json()) as Json;
    await new Promise((resolve) => setTimeout(resolve, 20));

    const res = await add(alice);
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject(entry);

    const after = (await (await t.call(alice, 'GET', path)).json()) as Json & {
      history: Json[];
    };
    expect(after.history).toHaveLength(1);
    expect(Date.parse(String(after.updatedAt))).toBeGreaterThan(
      Date.parse(String(before.updatedAt)),
    );
  });

  it.each([
    ['empty content', { ...entry, content: '   ' }],
    ['a missing date', { content: 'x' }],
    ['an invalid date', { ...entry, occurredOn: '2026-02-30' }],
    ['an extra field', { ...entry, userId: 'x' }],
    ['content over the limit', { ...entry, content: 'x'.repeat(20_001) }],
  ])('answers 400 for %s', async (_label, body) => {
    expect((await add(alice, body)).status).toBe(400);
  });

  it('updates and deletes an entry', async () => {
    const created = (await (await add(alice)).json()) as Json;
    const entryPath = `${path}/history/${created.id}`;

    const patched = await t.call(alice, 'PATCH', entryPath, {
      content: 'Rescheduled',
    });
    expect(patched.status).toBe(200);
    expect(await patched.json()).toMatchObject({
      content: 'Rescheduled',
      occurredOn: '2026-01-06',
    });
    expect((await t.call(alice, 'PATCH', entryPath, {})).status).toBe(400);

    expect((await t.call(alice, 'DELETE', entryPath)).status).toBe(204);
    expect((await t.call(alice, 'DELETE', entryPath)).status).toBe(404);
  });

  it("answers 404 for another user's application and entry", async () => {
    const created = (await (await add(alice)).json()) as Json;
    expect((await add(bob)).status).toBe(404);
    const entryPath = `${path}/history/${created.id}`;
    expect(
      (await t.call(bob, 'PATCH', entryPath, { content: 'x' })).status,
    ).toBe(404);
    expect((await t.call(bob, 'DELETE', entryPath)).status).toBe(404);
    expect(
      (await t.call(alice, 'GET', path).then((r) => r.json())) as Json,
    ).toMatchObject({
      history: [{ content: '**Screening** call' }],
    });
  });

  it('answers 400 for a malformed id', async () => {
    expect(
      (await t.call(alice, 'POST', '/applications/nope/history', entry)).status,
    ).toBe(400);
    expect((await t.call(alice, 'DELETE', `${path}/history/nope`)).status).toBe(
      400,
    );
  });
});
