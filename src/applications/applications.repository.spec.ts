import { eq, sql } from 'drizzle-orm';
import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../database/test-database.testing.js';
import { applicationFiles, applications } from './applications.schema.js';
import { ApplicationsRepository } from './applications.repository.js';
import type { ApplicationFields, ListQuery } from './applications.types.js';

const fields = (
  overrides: Partial<ApplicationFields> = {},
): ApplicationFields => ({
  company: 'Acme Corp',
  position: 'Backend Developer',
  appliedOn: '2026-01-05',
  status: 'no_response',
  engagement: 'medium',
  positionCategory: null,
  salary: null,
  employmentTypes: [],
  workModes: [],
  jobUrl: null,
  jobDescription: '',
  notes: '',
  ...overrides,
});

const query = (overrides: Partial<ListQuery> = {}): ListQuery => ({
  sort: 'appliedOn',
  order: 'desc',
  ...overrides,
});

describe('ApplicationsRepository', () => {
  let test: TestDatabase;
  let repository: ApplicationsRepository;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    test = await createTestDatabase();
    repository = new ApplicationsRepository(test.db);
    aliceId = await insertTestUser(test.db, 'alice');
    bobId = await insertTestUser(test.db, 'bob');
  });

  afterAll(async () => {
    await test.close();
  });

  beforeEach(async () => {
    await test.db.delete(applications);
  });

  const names = async (userId: string, q: Partial<ListQuery> = {}) =>
    (await repository.list(userId, query(q))).map((row) => row.company);

  it("list returns only the caller's applications", async () => {
    await repository.create(aliceId, fields({ company: 'Acme Corp' }));
    await repository.create(bobId, fields({ company: 'Globex' }));
    expect(await names(aliceId)).toEqual(['Acme Corp']);
    expect(await names(bobId)).toEqual(['Globex']);
  });

  describe('search', () => {
    beforeEach(async () => {
      await repository.create(
        aliceId,
        fields({ company: 'Acme Corp', position: 'Backend Developer' }),
      );
      await repository.create(
        aliceId,
        fields({ company: 'Globex', position: 'Data Analyst' }),
      );
    });

    it('matches company and position case-insensitively', async () => {
      expect(await names(aliceId, { q: 'acme' })).toEqual(['Acme Corp']);
      expect(await names(aliceId, { q: 'DEVELOPER' })).toEqual(['Acme Corp']);
      expect(await names(aliceId, { q: 'analyst' })).toEqual(['Globex']);
    });

    it('ignores a blank phrase', async () => {
      expect(await names(aliceId, { q: '   ' })).toHaveLength(2);
    });

    it('treats % and _ literally', async () => {
      expect(await names(aliceId, { q: '%' })).toEqual([]);
      expect(await names(aliceId, { q: '_' })).toEqual([]);
      expect(await names(aliceId, { q: '50%' })).toEqual([]);
      await repository.create(aliceId, fields({ company: 'Half%Off Ltd' }));
      expect(await names(aliceId, { q: 'half%off' })).toEqual(['Half%Off Ltd']);
    });

    it('treats an SQL injection payload as a plain phrase', async () => {
      expect(
        await names(aliceId, { q: "'; DROP TABLE applications; --" }),
      ).toEqual([]);
      expect(await names(aliceId, { q: "' OR '1'='1" })).toEqual([]);
      expect(await names(aliceId)).toHaveLength(2);
    });

    it("never matches another user's rows", async () => {
      await repository.create(bobId, fields({ company: 'Acme Secret' }));
      expect(await names(aliceId, { q: 'secret' })).toEqual([]);
    });
  });

  describe('sorting', () => {
    beforeEach(async () => {
      await repository.create(
        aliceId,
        fields({
          company: 'beta',
          position: 'Zed',
          appliedOn: '2026-01-02',
          status: 'offer',
          engagement: 'high',
        }),
      );
      await repository.create(
        aliceId,
        fields({
          company: 'Alpha',
          position: 'Yak',
          appliedOn: '2026-01-03',
          status: 'no_response',
          engagement: 'low',
        }),
      );
      await repository.create(
        aliceId,
        fields({
          company: 'Gamma',
          position: 'Xi',
          appliedOn: '2026-01-01',
          status: 'closed',
          engagement: 'medium',
        }),
      );
    });

    it('sorts by applied date', async () => {
      expect(
        await names(aliceId, { sort: 'appliedOn', order: 'desc' }),
      ).toEqual(['Alpha', 'beta', 'Gamma']);
      expect(await names(aliceId, { sort: 'appliedOn', order: 'asc' })).toEqual(
        ['Gamma', 'beta', 'Alpha'],
      );
    });

    it('sorts company and position alphabetically ignoring case', async () => {
      expect(await names(aliceId, { sort: 'company', order: 'asc' })).toEqual([
        'Alpha',
        'beta',
        'Gamma',
      ]);
      expect(await names(aliceId, { sort: 'position', order: 'asc' })).toEqual([
        'Gamma',
        'Alpha',
        'beta',
      ]);
    });

    it('sorts status in process order', async () => {
      expect(await names(aliceId, { sort: 'status', order: 'asc' })).toEqual([
        'Alpha',
        'beta',
        'Gamma',
      ]);
      expect(await names(aliceId, { sort: 'status', order: 'desc' })).toEqual([
        'Gamma',
        'beta',
        'Alpha',
      ]);
    });

    it('sorts engagement from low to high', async () => {
      expect(
        await names(aliceId, { sort: 'engagement', order: 'asc' }),
      ).toEqual(['Alpha', 'Gamma', 'beta']);
    });

    it('sorts by last update', async () => {
      await test.db
        .update(applications)
        .set({ updatedAt: sql`now() + interval '1 hour'` })
        .where(eq(applications.company, 'Gamma'));
      expect(
        (await names(aliceId, { sort: 'updatedAt', order: 'desc' }))[0],
      ).toBe('Gamma');
    });
  });

  it('create returns the stored record with ISO timestamps', async () => {
    const created = await repository.create(
      aliceId,
      fields({
        salary: 15000,
        employmentTypes: ['b2b'],
        workModes: ['remote', 'hybrid'],
        jobUrl: 'https://example.com/job',
      }),
    );
    expect(created).toMatchObject({
      company: 'Acme Corp',
      salary: 15000,
      employmentTypes: ['b2b'],
      workModes: ['remote', 'hybrid'],
      jobUrl: 'https://example.com/job',
    });
    expect(new Date(created.createdAt).toISOString()).toBe(created.createdAt);
    expect(created).not.toHaveProperty('userId');
  });

  it('update changes only the given fields and bumps updatedAt', async () => {
    const created = await repository.create(
      aliceId,
      fields({ notes: 'keep me' }),
    );
    await test.db
      .update(applications)
      .set({ updatedAt: sql`now() - interval '1 minute'` })
      .where(eq(applications.id, created.id));
    const before = await repository.findOne(aliceId, created.id);

    const updated = await repository.update(aliceId, created.id, {
      status: 'in_progress',
    });

    expect(updated).toMatchObject({ status: 'in_progress', notes: 'keep me' });
    expect(new Date(updated?.updatedAt ?? 0).getTime()).toBeGreaterThan(
      new Date(before?.updatedAt ?? 0).getTime(),
    );
  });

  it("findOne, update and remove of another user's application change nothing", async () => {
    const created = await repository.create(aliceId, fields());

    expect(await repository.findOne(bobId, created.id)).toBeUndefined();
    expect(
      await repository.update(bobId, created.id, { company: 'Hijacked' }),
    ).toBeUndefined();
    expect(await repository.remove(bobId, created.id)).toBeUndefined();

    expect(await repository.findOne(aliceId, created.id)).toMatchObject({
      company: 'Acme Corp',
    });
  });

  it("remove returns the storage keys of the application's files", async () => {
    const created = await repository.create(aliceId, fields());
    await test.db.insert(applicationFiles).values({
      applicationId: created.id,
      userId: aliceId,
      fileName: 'cv.pdf',
      contentType: 'application/pdf',
      sizeBytes: 4,
      storageKey: 'repo-test-key',
    });

    expect(await repository.remove(aliceId, created.id)).toEqual({
      fileKeys: ['repo-test-key'],
    });
    expect(await repository.findOne(aliceId, created.id)).toBeUndefined();
  });
});
