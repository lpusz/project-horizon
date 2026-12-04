import { eq, sql } from 'drizzle-orm';
import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../../database/test-database.testing.js';
import { ApplicationsRepository } from '../applications.repository.js';
import { applicationLinks, applications } from '../applications.schema.js';
import { LinksRepository } from './links.repository.js';

describe('LinksRepository', () => {
  let test: TestDatabase;
  let links: LinksRepository;
  let aliceId: string;
  let bobId: string;
  let applicationId: string;

  beforeAll(async () => {
    test = await createTestDatabase();
    links = new LinksRepository(test.db);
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

  const link = { label: 'Recording', url: 'https://example.com/recording' };

  it('create, update and remove bump the application updatedAt', async () => {
    const created = await links.create(aliceId, applicationId, link);
    expect(created).toMatchObject(link);
    expect(await wasTouched()).toBe(true);

    await pastUpdatedAt();
    const updated = await links.update(
      aliceId,
      applicationId,
      created?.id ?? '',
      {
        label: 'Renamed',
      },
    );
    expect(updated).toMatchObject({ label: 'Renamed', url: link.url });
    expect(await wasTouched()).toBe(true);

    await pastUpdatedAt();
    expect(await links.remove(aliceId, applicationId, created?.id ?? '')).toBe(
      true,
    );
    expect(await links.listFor(aliceId, applicationId)).toEqual([]);
    expect(await wasTouched()).toBe(true);
  });

  it("another user's application and link are untouchable", async () => {
    expect(await links.create(bobId, applicationId, link)).toBeUndefined();
    const created = await links.create(aliceId, applicationId, link);
    await pastUpdatedAt();
    const id = created?.id ?? '';
    expect(
      await links.update(bobId, applicationId, id, { label: 'x' }),
    ).toBeUndefined();
    expect(await links.remove(bobId, applicationId, id)).toBe(false);
    expect(await links.listFor(bobId, applicationId)).toEqual([]);
    expect(await links.listFor(aliceId, applicationId)).toHaveLength(1);
    expect(await wasTouched()).toBe(false);
  });

  it('listFor returns links in the order they were added', async () => {
    await links.create(aliceId, applicationId, { ...link, label: 'first' });
    const second = await links.create(aliceId, applicationId, {
      ...link,
      label: 'second',
    });
    // now() has ms resolution, so two quick inserts can tie and the random id decides.
    await test.db
      .update(applicationLinks)
      .set({ createdAt: new Date(Date.now() + 60_000) })
      .where(eq(applicationLinks.id, second?.id ?? ''));
    const labels = (await links.listFor(aliceId, applicationId)).map(
      (l) => l.label,
    );
    expect(labels).toEqual(['first', 'second']);
  });
});
