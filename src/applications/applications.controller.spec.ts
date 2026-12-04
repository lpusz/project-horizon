import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from './applications-test-app.testing.js';

const valid = {
  company: 'Acme Corp',
  position: 'Backend Developer',
  appliedOn: '2026-01-05',
};

describe('ApplicationsController', () => {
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

  const create = async (cookie: string, body: object = valid) => {
    const res = await t.call(cookie, 'POST', '/applications', body);
    return {
      res,
      json: (await res.json()) as { id: string } & Record<string, unknown>,
    };
  };

  it('answers 401 without a session', async () => {
    expect((await t.call(undefined, 'GET', '/applications')).status).toBe(401);
    expect(
      (await t.call(undefined, 'POST', '/applications', valid)).status,
    ).toBe(401);
  });

  it('creates with the documented defaults and lists the new application', async () => {
    const { res, json } = await create(alice);
    expect(res.status).toBe(201);
    expect(json).toMatchObject({
      ...valid,
      status: 'no_response',
      engagement: 'medium',
      positionCategory: null,
      salary: null,
      employmentTypes: [],
      workModes: [],
      jobUrl: null,
      notes: '',
      history: [],
      links: [],
      files: [],
    });

    const list = await t.call(alice, 'GET', '/applications');
    const body = (await list.json()) as { items: { id: string }[] };
    expect(list.status).toBe(200);
    expect(body.items.map((item) => item.id)).toContain(json.id);
    expect(JSON.stringify(body)).not.toContain('userId');
  });

  it.each([
    ['a missing company', { ...valid, company: undefined }],
    ['a blank position', { ...valid, position: '   ' }],
    [
      'an extra field',
      { ...valid, userId: '11111111-1111-4111-8111-111111111111' },
    ],
    ['a negative salary', { ...valid, salary: -1 }],
    ['a fractional salary', { ...valid, salary: 10.5 }],
    ['a javascript: job url', { ...valid, jobUrl: 'javascript:alert(1)' }],
    ['an ftp job url', { ...valid, jobUrl: 'ftp://example.com/job' }],
    ['an invalid date', { ...valid, appliedOn: '2026-13-45' }],
    ['an unknown status', { ...valid, status: 'hired' }],
    ['notes over the limit', { ...valid, notes: 'x'.repeat(50_001) }],
  ])('answers 400 for %s', async (_label, body) => {
    expect((await t.call(alice, 'POST', '/applications', body)).status).toBe(
      400,
    );
  });

  it('accepts 50 000-character notes and job description with Polish characters', async () => {
    const long = 'Zażółć gęślą jaźń. '.repeat(2631).slice(0, 50_000);
    const { res, json } = await create(alice, {
      ...valid,
      notes: long,
      jobDescription: long,
    });
    expect(res.status).toBe(201);
    expect(json.notes).toBe(long);
  });

  it('deduplicates multi-select values', async () => {
    const { json } = await create(alice, {
      ...valid,
      employmentTypes: ['b2b', 'b2b', 'uop'],
      workModes: ['remote', 'remote'],
    });
    expect(json.employmentTypes).toEqual(['b2b', 'uop']);
    expect(json.workModes).toEqual(['remote']);
  });

  describe('list query', () => {
    beforeAll(async () => {
      await create(bob, {
        ...valid,
        company: 'Zeta Studio',
        position: 'Designer',
        appliedOn: '2026-02-01',
      });
      await create(bob, {
        ...valid,
        company: 'Alpha Labs',
        position: 'Engineer',
        appliedOn: '2026-03-01',
      });
    });

    const companies = async (query: string) => {
      const res = await t.call(bob, 'GET', `/applications${query}`);
      expect(res.status).toBe(200);
      return ((await res.json()) as { items: { company: string }[] }).items.map(
        (i) => i.company,
      );
    };

    it('searches, sorts and orders', async () => {
      expect(await companies('?q=alpha')).toEqual(['Alpha Labs']);
      expect(await companies('?sort=company&order=asc')).toEqual([
        'Alpha Labs',
        'Zeta Studio',
      ]);
      expect(await companies('?sort=company&order=desc')).toEqual([
        'Zeta Studio',
        'Alpha Labs',
      ]);
      expect(await companies('')).toEqual(['Alpha Labs', 'Zeta Studio']);
    });

    it('answers 400 for an unknown or malicious sort field and an extra parameter', async () => {
      for (const query of [
        '?sort=salary',
        `?sort=${encodeURIComponent('company; DROP TABLE applications')}`,
        '?order=sideways',
        '?limit=5',
        '?status=unknown_status',
        '?engagement=extreme',
        '?appliedPeriod=last_1000d',
      ]) {
        expect((await t.call(bob, 'GET', `/applications${query}`)).status).toBe(
          400,
        );
      }
    });

    it('filters by single and multi-value status, engagement, and appliedPeriod', async () => {
      const today = new Date().toISOString().slice(0, 10);
      await create(bob, {
        ...valid,
        company: 'Today Offer',
        appliedOn: today,
        status: 'offer',
        engagement: 'high',
      });
      expect(await companies('?status=offer')).toEqual(['Today Offer']);
      expect(
        await companies('?status=offer&status=no_response&engagement=high'),
      ).toEqual(['Today Offer']);
      expect(await companies('?appliedPeriod=last_7d')).toEqual([
        'Today Offer',
      ]);
      expect(await companies('?appliedPeriod=older_than_30d')).toEqual([
        'Alpha Labs',
        'Zeta Studio',
      ]);
    });

    it('treats an injection payload in q as a plain phrase', async () => {
      expect(
        await companies(
          `?q=${encodeURIComponent("'; DROP TABLE applications; --")}`,
        ),
      ).toEqual([]);
      expect(await companies('')).toHaveLength(3);
    });
  });

  describe("another user's application", () => {
    it('answers 404 to read, update and delete', async () => {
      const { json } = await create(alice);
      const path = `/applications/${json.id}`;
      expect((await t.call(bob, 'GET', path)).status).toBe(404);
      expect(
        (await t.call(bob, 'PATCH', path, { company: 'Hijacked' })).status,
      ).toBe(404);
      expect((await t.call(bob, 'DELETE', path)).status).toBe(404);
      expect(
        (
          (await (await t.call(alice, 'GET', path)).json()) as {
            company: string;
          }
        ).company,
      ).toBe('Acme Corp');
    });
  });

  it('answers 400 for a malformed id and 404 for an unknown one', async () => {
    for (const method of ['GET', 'PATCH', 'DELETE']) {
      expect(
        (
          await t.call(
            alice,
            method,
            '/applications/not-a-uuid',
            method === 'PATCH' ? { notes: 'x' } : undefined,
          )
        ).status,
      ).toBe(400);
    }
    const unknown = '/applications/11111111-1111-4111-8111-111111111111';
    expect((await t.call(alice, 'GET', unknown)).status).toBe(404);
  });

  it('updates only the given fields, bumps updatedAt and rejects an empty patch', async () => {
    const { json } = await create(alice, { ...valid, notes: 'keep me' });
    const path = `/applications/${json.id}`;

    expect((await t.call(alice, 'PATCH', path, {})).status).toBe(400);
    expect(
      (await t.call(alice, 'PATCH', path, { status: 'hired' })).status,
    ).toBe(400);

    await new Promise((resolve) => setTimeout(resolve, 20));
    const res = await t.call(alice, 'PATCH', path, { status: 'in_progress' });
    const updated = (await res.json()) as Record<string, string>;
    expect(res.status).toBe(200);
    expect(updated).toMatchObject({
      status: 'in_progress',
      notes: 'keep me',
      engagement: 'medium',
    });
    expect(Date.parse(updated.updatedAt ?? '')).toBeGreaterThan(
      Date.parse(String(json.updatedAt)),
    );
  });

  it('deletes with 204 and the application is then gone', async () => {
    const { json } = await create(alice);
    const path = `/applications/${json.id}`;
    expect((await t.call(alice, 'DELETE', path)).status).toBe(204);
    expect((await t.call(alice, 'GET', path)).status).toBe(404);
  });
});
