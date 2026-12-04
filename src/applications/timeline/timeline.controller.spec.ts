import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';
import type { TimelineResponse } from './timeline.types.js';

type Json = Record<string, unknown> & { id: string };

describe('TimelineController', () => {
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

  it('rejects unauthenticated requests and API keys with 401', async () => {
    expect(
      (await t.call(undefined, 'GET', '/applications/timeline')).status,
    ).toBe(401);

    const apiKey = await t.createApiKey(alice, 'Timeline test key');
    const withKey = await t.call(
      undefined,
      'GET',
      '/applications/timeline',
      undefined,
      { authorization: `Bearer ${apiKey}` },
    );
    expect(withKey.status).toBe(401);
  });

  it('rejects invalid query parameters with 400', async () => {
    expect(
      (
        await t.call(
          alice,
          'GET',
          '/applications/timeline?includeFinished=maybe',
        )
      ).status,
    ).toBe(400);

    expect(
      (await t.call(alice, 'GET', '/applications/timeline?status=unknown'))
        .status,
    ).toBe(400);

    expect(
      (await t.call(alice, 'GET', '/applications/timeline?engagement=extreme'))
        .status,
    ).toBe(400);

    expect(
      (await t.call(alice, 'GET', '/applications/timeline?extra=1')).status,
    ).toBe(400);
  });

  it('returns active applications by default, supports includeFinished, filters, history milestones, and isolates users', async () => {
    // Empty state for Alice & Bob
    const initialRes = await t.call(alice, 'GET', '/applications/timeline');
    expect(initialRes.status).toBe(200);
    expect(await initialRes.json()).toEqual({
      items: [],
      totalApplications: 0,
    });

    // Alice creates an active application with multiple history entries (including a future date)
    const activeApp = (await (
      await t.call(alice, 'POST', '/applications', {
        company: 'Acme Tech',
        position: 'Senior Engineer',
        appliedOn: '2026-11-10',
        status: 'in_progress',
        engagement: 'high',
      })
    ).json()) as Json;

    await t.call(alice, 'POST', `/applications/${activeApp.id}/history`, {
      occurredOn: '2026-12-10',
      content: 'Final panel interview scheduled',
    });
    await t.call(alice, 'POST', `/applications/${activeApp.id}/history`, {
      occurredOn: '2026-11-15',
      content: 'Recruiter screening call',
    });

    // Alice creates a closed application
    const closedApp = (await (
      await t.call(alice, 'POST', '/applications', {
        company: 'Closed Corp',
        position: 'Backend Dev',
        appliedOn: '2026-10-01',
        status: 'closed',
        engagement: 'low',
      })
    ).json()) as Json;

    // Bob creates an active application with history
    const bobApp = (await (
      await t.call(bob, 'POST', '/applications', {
        company: 'Bob Secret Co',
        position: 'Lead Dev',
        appliedOn: '2026-11-20',
        status: 'offer',
        engagement: 'high',
      })
    ).json()) as Json;

    await t.call(bob, 'POST', `/applications/${bobApp.id}/history`, {
      occurredOn: '2026-11-25',
      content: 'Offer received',
    });

    // Default query returns only Alice's active application, while totalApplications reflects all 2
    const activeRes = await t.call(alice, 'GET', '/applications/timeline');
    expect(activeRes.status).toBe(200);
    const activeBody = (await activeRes.json()) as TimelineResponse;
    expect(activeBody.totalApplications).toBe(2);
    expect(activeBody.items).toHaveLength(1);
    expect(activeBody.items[0]?.id).toBe(activeApp.id);
    expect(activeBody.items[0]?.reachedProcessAt).not.toBeNull();
    expect(
      activeBody.items[0]?.history.map((entry) => ({
        occurredOn: entry.occurredOn,
        content: entry.content,
      })),
    ).toEqual([
      { occurredOn: '2026-11-15', content: 'Recruiter screening call' },
      { occurredOn: '2026-12-10', content: 'Final panel interview scheduled' },
    ]);

    // includeFinished=true includes closed application
    const allRes = await t.call(
      alice,
      'GET',
      '/applications/timeline?includeFinished=true',
    );
    expect(allRes.status).toBe(200);
    const allBody = (await allRes.json()) as TimelineResponse;
    expect(allBody.totalApplications).toBe(2);
    expect(allBody.items.map((item) => item.id)).toEqual([
      activeApp.id,
      closedApp.id,
    ]);

    // Filter by engagement
    const lowRes = await t.call(
      alice,
      'GET',
      '/applications/timeline?includeFinished=true&engagement=low',
    );
    expect(lowRes.status).toBe(200);
    const lowBody = (await lowRes.json()) as TimelineResponse;
    expect(lowBody.items.map((item) => item.id)).toEqual([closedApp.id]);

    // Bob sees only his own application and history
    const bobRes = await t.call(bob, 'GET', '/applications/timeline');
    expect(bobRes.status).toBe(200);
    const bobBody = (await bobRes.json()) as TimelineResponse;
    expect(bobBody.totalApplications).toBe(1);
    expect(bobBody.items).toHaveLength(1);
    expect(bobBody.items[0]?.id).toBe(bobApp.id);
    expect(bobBody.items[0]?.history).toHaveLength(1);
    expect(bobBody.items[0]?.history[0]?.content).toBe('Offer received');
  });
});
