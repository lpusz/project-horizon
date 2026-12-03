import { eq, sql } from 'drizzle-orm';
import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../../database/test-database.testing.js';
import { ApplicationsRepository } from '../applications.repository.js';
import { applications } from '../applications.schema.js';
import { HistoryRepository } from './history.repository.js';

describe('HistoryRepository', () => {
  let test: TestDatabase;
  let history: HistoryRepository;
  let aliceId: string;
  let bobId: string;
  let applicationId: string;

  beforeAll(async () => {
    test = await createTestDatabase();
    history = new HistoryRepository(test.db);
    aliceId = await insertTestUser(test.db, 'alice');
    bobId = await insertTestUser(test.db, 'bob');
  });

  afterAll(async () => {
    await test.close();
  });

  beforeEach(async () => {
    await test.db.delete(applications);
    const created = await new ApplicationsRepository(test.db).create(aliceId, {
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
    });
    applicationId = created.id;
    await pastUpdatedAt();
  });

  // Moves updatedAt into the past so "bumped" is a strict comparison without sleeping.
  const pastUpdatedAt = () =>
    test.db
      .update(applications)
      .set({ updatedAt: sql`now() - interval '1 minute'` })
      .where(eq(applications.id, applicationId));

  const wasTouched = async () => {
    const [row] = await test.db
      .select({
        touched: sql<boolean>`${applications.updatedAt} > now() - interval '30 seconds'`,
      })
      .from(applications)
      .where(eq(applications.id, applicationId));
    return row?.touched ?? false;
  };

  const entry = { occurredOn: '2026-01-06', content: 'Screening call' };

  it("create stores the entry and bumps the application's updatedAt", async () => {
    const created = await history.create(aliceId, applicationId, entry);
    expect(created).toMatchObject(entry);
    expect(await wasTouched()).toBe(true);
  });

  it('update changes the entry and bumps updatedAt', async () => {
    const created = await history.create(aliceId, applicationId, entry);
    await pastUpdatedAt();
    const updated = await history.update(
      aliceId,
      applicationId,
      created?.id ?? '',
      {
        content: 'Rescheduled',
      },
    );
    expect(updated).toMatchObject({
      occurredOn: '2026-01-06',
      content: 'Rescheduled',
    });
    expect(await wasTouched()).toBe(true);
  });

  it('remove deletes the entry and bumps updatedAt', async () => {
    const created = await history.create(aliceId, applicationId, entry);
    await pastUpdatedAt();
    expect(
      await history.remove(aliceId, applicationId, created?.id ?? ''),
    ).toBe(true);
    expect(await history.listFor(aliceId, applicationId)).toEqual([]);
    expect(await wasTouched()).toBe(true);
  });

  it("create for another user's application returns undefined and touches nothing", async () => {
    expect(await history.create(bobId, applicationId, entry)).toBeUndefined();
    expect(await history.listFor(aliceId, applicationId)).toEqual([]);
    expect(await wasTouched()).toBe(false);
  });

  it("update and remove of another user's entry change nothing", async () => {
    const created = await history.create(aliceId, applicationId, entry);
    await pastUpdatedAt();
    const id = created?.id ?? '';
    expect(
      await history.update(bobId, applicationId, id, { content: 'x' }),
    ).toBeUndefined();
    expect(await history.remove(bobId, applicationId, id)).toBe(false);
    expect(await history.listFor(aliceId, applicationId)).toHaveLength(1);
    expect(await wasTouched()).toBe(false);
  });

  it('listFor returns the newest event first', async () => {
    await history.create(aliceId, applicationId, {
      occurredOn: '2026-01-06',
      content: 'second',
    });
    await history.create(aliceId, applicationId, {
      occurredOn: '2026-01-02',
      content: 'first',
    });
    await history.create(aliceId, applicationId, {
      occurredOn: '2026-01-10',
      content: 'third',
    });
    const contents = (await history.listFor(aliceId, applicationId)).map(
      (e) => e.content,
    );
    expect(contents).toEqual(['third', 'second', 'first']);
  });
});
