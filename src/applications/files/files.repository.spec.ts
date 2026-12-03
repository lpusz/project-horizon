import { eq, sql } from 'drizzle-orm';
import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../../database/test-database.testing.js';
import { ApplicationsRepository } from '../applications.repository.js';
import { applications } from '../applications.schema.js';
import { FilesRepository } from './files.repository.js';

describe('FilesRepository', () => {
  let test: TestDatabase;
  let files: FilesRepository;
  let aliceId: string;
  let bobId: string;
  let applicationId: string;
  let counter = 0;

  beforeAll(async () => {
    test = await createTestDatabase();
    files = new FilesRepository(test.db);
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

  const meta = () => ({
    fileName: 'cv.pdf',
    contentType: 'application/pdf',
    sizeBytes: 12,
    storageKey: `key-${(counter += 1)}`,
  });

  it('create and remove bump the application updatedAt and expose no storage key', async () => {
    const created = await files.create(aliceId, applicationId, meta());
    expect(created).toMatchObject({ fileName: 'cv.pdf', sizeBytes: 12 });
    expect(created).not.toHaveProperty('storageKey');
    expect(await wasTouched()).toBe(true);

    await pastUpdatedAt();
    const key = await files.remove(aliceId, applicationId, created?.id ?? '');
    expect(key).toMatch(/^key-/);
    expect(await files.listFor(aliceId, applicationId)).toEqual([]);
    expect(await wasTouched()).toBe(true);
  });

  it('findOne returns the storage key for the owner only', async () => {
    const created = await files.create(aliceId, applicationId, meta());
    const id = created?.id ?? '';
    expect(await files.findOne(aliceId, applicationId, id)).toMatchObject({
      storageKey: expect.stringMatching(/^key-/),
      contentType: 'application/pdf',
    });
    expect(await files.findOne(bobId, applicationId, id)).toBeUndefined();
  });

  it("another user's application and file are untouchable", async () => {
    expect(await files.create(bobId, applicationId, meta())).toBeUndefined();
    const created = await files.create(aliceId, applicationId, meta());
    await pastUpdatedAt();
    expect(
      await files.remove(bobId, applicationId, created?.id ?? ''),
    ).toBeUndefined();
    expect(await files.listFor(bobId, applicationId)).toEqual([]);
    expect(await files.listFor(aliceId, applicationId)).toHaveLength(1);
    expect(await wasTouched()).toBe(false);
  });
});
