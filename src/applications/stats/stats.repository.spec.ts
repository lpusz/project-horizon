import {
  createTestDatabase,
  insertTestUser,
  type TestDatabase,
} from '../../database/test-database.testing.js';
import { ApplicationsRepository } from '../applications.repository.js';
import type { ApplicationFields } from '../applications.types.js';
import { StatsRepository } from './stats.repository.js';
import { StatsService } from './stats.service.js';

const baseFields = (
  overrides: Partial<ApplicationFields> = {},
): ApplicationFields => ({
  company: 'Acme',
  position: 'Engineer',
  appliedOn: '2026-04-10',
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

describe('StatsRepository & StatsService', () => {
  let database: TestDatabase;
  let apps: ApplicationsRepository;
  let stats: StatsService;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    database = await createTestDatabase();
    apps = new ApplicationsRepository(database.db);
    stats = new StatsService(new StatsRepository(database.db));
    alice = await insertTestUser(database.db, 'alice');
    bob = await insertTestUser(database.db, 'bob');
  });

  afterEach(async () => {
    await database.close();
  });

  it('returns zero counts and safe 0% rates when the user has no applications', async () => {
    const result = await stats.getForUser(
      alice,
      new Date('2026-04-20T12:00:00Z'),
    );

    expect(result).toEqual({
      currentState: {
        total: 0,
        byStatus: [
          { status: 'no_response', count: 0, percentage: 0 },
          { status: 'in_progress', count: 0, percentage: 0 },
          { status: 'offer', count: 0, percentage: 0 },
          { status: 'rejected', count: 0, percentage: 0 },
          { status: 'closed', count: 0, percentage: 0 },
        ],
        activity: {
          last7Days: 0,
          last30Days: 0,
          noResponseOver14Days: 0,
        },
        byPositionCategory: {
          manager: { count: 0, percentage: 0 },
          employee: { count: 0, percentage: 0 },
          unspecified: { count: 0, percentage: 0 },
        },
      },
      effectiveness: {
        reachedProcess: { count: 0, percentage: 0 },
        rejected: { count: 0, percentage: 0 },
        noResponse: { count: 0, percentage: 0 },
        byEngagement: [
          {
            engagement: 'high',
            total: 0,
            reachedProcessCount: 0,
            conversionRate: 0,
          },
          {
            engagement: 'medium',
            total: 0,
            reachedProcessCount: 0,
            conversionRate: 0,
          },
          {
            engagement: 'low',
            total: 0,
            reachedProcessCount: 0,
            conversionRate: 0,
          },
        ],
      },
    });
  });

  it('computes current state, date boundaries, categories, monotonic process conversion, and isolates users', async () => {
    const now = new Date('2026-04-20T12:00:00Z');
    // Reference cutoffs for 2026-04-20:
    // since7Days = 2026-04-13, since30Days = 2026-03-21, staleBefore14Days = 2026-04-06.

    // 1. Recent no_response (within 7d, not stale), high engagement, manager
    await apps.create(
      alice,
      baseFields({
        appliedOn: '2026-04-18',
        status: 'no_response',
        engagement: 'high',
        positionCategory: 'manager',
      }),
    );

    // 2. Exactly 14 days old no_response (2026-04-06 -> NOT >14 days), medium engagement, employee
    await apps.create(
      alice,
      baseFields({
        appliedOn: '2026-04-06',
        status: 'no_response',
        engagement: 'medium',
        positionCategory: 'employee',
      }),
    );

    // 3. 15 days old no_response (2026-04-05 -> stale >14 days, within 30d), low engagement, unspecified
    await apps.create(
      alice,
      baseFields({
        appliedOn: '2026-04-05',
        status: 'no_response',
        engagement: 'low',
        positionCategory: null,
      }),
    );

    // 4. Created as in_progress, then later rejected -> MUST still count as reachedProcess!
    const reachedThenRejected = await apps.create(
      alice,
      baseFields({
        appliedOn: '2026-03-10',
        status: 'in_progress',
        engagement: 'high',
        positionCategory: 'manager',
      }),
    );
    expect(reachedThenRejected.reachedProcessAt).not.toBeNull();
    const afterReject = await apps.update(alice, reachedThenRejected.id, {
      status: 'rejected',
    });
    expect(afterReject?.reachedProcessAt).toBe(
      reachedThenRejected.reachedProcessAt,
    );

    // 5. Created as no_response, moved to offer, then closed -> MUST preserve reachedProcessAt!
    const movedToOffer = await apps.create(
      alice,
      baseFields({
        appliedOn: '2026-04-13',
        status: 'no_response',
        engagement: 'medium',
        positionCategory: 'employee',
      }),
    );
    expect(movedToOffer.reachedProcessAt).toBeNull();
    const atOffer = await apps.update(alice, movedToOffer.id, {
      status: 'offer',
    });
    expect(atOffer?.reachedProcessAt).not.toBeNull();
    const afterClose = await apps.update(alice, movedToOffer.id, {
      status: 'closed',
    });
    expect(afterClose?.reachedProcessAt).toBe(atOffer?.reachedProcessAt);

    // 6. Direct offer on creation -> counts as in offer and reachedProcess
    await apps.create(
      alice,
      baseFields({
        appliedOn: '2026-03-21',
        status: 'offer',
        engagement: 'high',
        positionCategory: 'employee',
      }),
    );

    // Bob's application must never leak into Alice's statistics.
    await apps.create(
      bob,
      baseFields({
        appliedOn: '2026-04-19',
        status: 'in_progress',
        engagement: 'high',
        positionCategory: 'manager',
      }),
    );

    const result = await stats.getForUser(alice, now);

    expect(result.currentState).toEqual({
      total: 6,
      byStatus: [
        { status: 'no_response', count: 3, percentage: 50 },
        { status: 'in_progress', count: 0, percentage: 0 },
        { status: 'offer', count: 1, percentage: 16.7 },
        { status: 'rejected', count: 1, percentage: 16.7 },
        { status: 'closed', count: 1, percentage: 16.7 },
      ],
      activity: {
        last7Days: 2, // 2026-04-18, 2026-04-13
        last30Days: 5, // all except 2026-03-10
        noResponseOver14Days: 1, // only 2026-04-05
      },
      byPositionCategory: {
        manager: { count: 2, percentage: 33.3 },
        employee: { count: 3, percentage: 50 },
        unspecified: { count: 1, percentage: 16.7 },
      },
    });

    expect(result.effectiveness).toEqual({
      reachedProcess: { count: 3, percentage: 50 },
      rejected: { count: 1, percentage: 16.7 },
      noResponse: { count: 3, percentage: 50 },
      byEngagement: [
        {
          engagement: 'high',
          total: 3,
          reachedProcessCount: 2,
          conversionRate: 66.7,
        },
        {
          engagement: 'medium',
          total: 2,
          reachedProcessCount: 1,
          conversionRate: 50,
        },
        {
          engagement: 'low',
          total: 1,
          reachedProcessCount: 0,
          conversionRate: 0,
        },
      ],
    });
  });
});
