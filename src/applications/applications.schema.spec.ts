import { count, eq } from 'drizzle-orm';
import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../database/test-database.testing.js';
import {
  applicationFiles,
  applicationHistoryEntries,
  applicationLinks,
  applications,
} from './applications.schema.js';

describe('applications schema', () => {
  let test: TestDatabase;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    test = await createTestDatabase();
    aliceId = await insertTestUser(test.db, 'alice');
    bobId = await insertTestUser(test.db, 'bob');
  });

  afterAll(async () => {
    await test.close();
  });

  const insertApplication = async (userId: string) => {
    const [row] = await test.db
      .insert(applications)
      .values({
        userId,
        company: 'Acme Corp',
        position: 'Backend Developer',
        appliedOn: '2026-01-05',
      })
      .returning({ id: applications.id });
    if (!row) throw new Error('Application was not inserted');
    return row.id;
  };

  it('applies the documented defaults', async () => {
    const id = await insertApplication(aliceId);
    const [row] = await test.db
      .select()
      .from(applications)
      .where(eq(applications.id, id));
    expect(row).toMatchObject({
      status: 'no_response',
      engagement: 'medium',
      positionCategory: null,
      salary: null,
      employmentTypes: [],
      workModes: [],
      notes: '',
      jobDescription: '',
    });
  });

  it('cascades history, links and files when an application is deleted', async () => {
    const applicationId = await insertApplication(aliceId);
    await test.db.insert(applicationHistoryEntries).values({
      applicationId,
      userId: aliceId,
      occurredOn: '2026-01-06',
      content: 'Screening call',
    });
    await test.db.insert(applicationLinks).values({
      applicationId,
      userId: aliceId,
      label: 'Repo',
      url: 'https://example.com/repo',
    });
    await test.db.insert(applicationFiles).values({
      applicationId,
      userId: aliceId,
      fileName: 'cv.pdf',
      contentType: 'application/pdf',
      sizeBytes: 10,
      storageKey: 'cascade-key',
    });

    await test.db
      .delete(applications)
      .where(eq(applications.id, applicationId));

    for (const table of [
      applicationHistoryEntries,
      applicationLinks,
      applicationFiles,
    ]) {
      const [row] = await test.db
        .select({ total: count() })
        .from(table)
        .where(eq(table.applicationId, applicationId));
      expect(row?.total).toBe(0);
    }
  });

  it('rejects a child row whose user_id does not own the application', async () => {
    const applicationId = await insertApplication(aliceId);
    await expect(
      test.db.insert(applicationHistoryEntries).values({
        applicationId,
        userId: bobId,
        occurredOn: '2026-01-06',
        content: 'Not mine',
      }),
    ).rejects.toThrow();
  });

  it('rejects a negative salary', async () => {
    await expect(
      test.db.insert(applications).values({
        userId: aliceId,
        company: 'Globex',
        position: 'Engineer',
        appliedOn: '2026-01-05',
        salary: -1,
      }),
    ).rejects.toThrow();
  });
});
