import { eq } from 'drizzle-orm';
import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';
import { applications } from '../applications.schema.js';
import { pdfFixture } from '../files/file-fixtures.testing.js';
import type { DigestResponse } from './digest.types.js';

type Json = Record<string, unknown> & { id: string };

const bearer = (key: string) => ({ authorization: `Bearer ${key}` });

const utcDateDaysAgo = (days: number): string => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days),
  )
    .toISOString()
    .slice(0, 10);
};

const utcDateDaysAhead = (days: number): string => utcDateDaysAgo(-days);

describe('DigestController', () => {
  let t: ApplicationsTestApp;
  let aliceCookie: string;
  let bobCookie: string;
  let aliceKey: string;
  let bobKey: string;

  beforeAll(async () => {
    t = await startApplicationsApp();
    aliceCookie = await t.login('alice');
    bobCookie = await t.login('bob');
    aliceKey = await t.createApiKey(aliceCookie, 'n8n digest');
    bobKey = await t.createApiKey(bobCookie, 'bob digest');
  });

  afterAll(async () => {
    await t.close();
  });

  const getDigest = (key: string, qs = '') =>
    t.call(
      undefined,
      'GET',
      `/applications/digest${qs ? `?${qs}` : ''}`,
      undefined,
      bearer(key),
    );

  it('rejects unauthenticated requests, session cookies, revoked keys, and deactivated users with 401', async () => {
    expect(
      (await t.call(undefined, 'GET', '/applications/digest')).status,
    ).toBe(401);
    expect(
      (await t.call(aliceCookie, 'GET', '/applications/digest')).status,
    ).toBe(401);

    const tempKey = await t.createApiKey(aliceCookie, 'Temporary key');
    const keysRes = await t.call(aliceCookie, 'GET', '/api-keys');
    const keysBody = (await keysRes.json()) as {
      items: Array<{ id: string; name: string }>;
    };
    const tempRecord = keysBody.items.find((k) => k.name === 'Temporary key');
    expect(tempRecord).toBeDefined();
    await t.call(aliceCookie, 'DELETE', `/api-keys/${tempRecord?.id}`);
    expect((await getDigest(tempKey)).status).toBe(401);

    expect((await getDigest(bobKey)).status).toBe(200);
    t.deactivate('bob');
    expect((await getDigest(bobKey)).status).toBe(401);
  });

  it('rejects invalid query parameters with 400', async () => {
    const invalid = [
      'days=0',
      'days=999',
      'staleAfterDays=2',
      'includeJobDescriptions=invalid',
      'extra=1',
    ];
    for (const qs of invalid) {
      expect((await getDigest(aliceKey, qs)).status).toBe(400);
    }
  });

  it('returns 200 with zeroed summary and Cache-Control: no-store for an empty account', async () => {
    const res = await getDigest(aliceKey);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');

    const body = (await res.json()) as DigestResponse;
    expect(body.summary).toEqual({
      totalApplications: 0,
      activeCount: 0,
      byStatus: {
        no_response: 0,
        in_progress: 0,
        offer: 0,
        rejected: 0,
        closed: 0,
      },
      windowActivity: {
        newApplicationsCount: 0,
        historyEntriesCount: 0,
        reachedProcessCount: 0,
        finishedCount: 0,
      },
      attentionSignals: {
        followUpWindowCount: 0,
        staleNoResponseCount: 0,
        silentInProgressCount: 0,
      },
    });
    expect(body.applications).toEqual([]);
    expect(body.recentTimeline).toEqual([]);
  });

  it('scopes applications, excludes attachments and PII, isolates users, and toggles jobDescription', async () => {
    const followUpApp = (await (
      await t.call(aliceCookie, 'POST', '/applications', {
        company: 'FollowUp Co',
        position: 'Engineering Manager',
        appliedOn: utcDateDaysAgo(16),
        status: 'no_response',
        engagement: 'high',
      })
    ).json()) as Json;

    const activeApp = (await (
      await t.call(aliceCookie, 'POST', '/applications', {
        company: 'Acme Corp',
        position: 'Staff Backend Engineer',
        appliedOn: utcDateDaysAgo(12),
        status: 'in_progress',
        engagement: 'high',
        positionCategory: 'employee',
        salary: 35000,
        employmentTypes: ['b2b'],
        workModes: ['remote'],
        jobUrl: 'https://acme.example.com/jobs/1',
        jobDescription: 'Detailed markdown JD for Acme',
        notes: 'Promised technical invite on Friday.',
      })
    ).json()) as Json;

    await t.call(aliceCookie, 'POST', `/applications/${activeApp.id}/history`, {
      occurredOn: utcDateDaysAgo(10),
      content: 'Initial screening call',
    });
    await t.call(aliceCookie, 'POST', `/applications/${activeApp.id}/history`, {
      occurredOn: utcDateDaysAgo(2),
      content: 'Technical task submitted',
    });
    await t.call(aliceCookie, 'POST', `/applications/${activeApp.id}/history`, {
      occurredOn: utcDateDaysAhead(3),
      content: 'Final system design interview',
    });
    await t.call(aliceCookie, 'POST', `/applications/${activeApp.id}/links`, {
      label: 'Engineering blog',
      url: 'https://acme.example.com/eng',
    });

    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(pdfFixture)], { type: 'application/pdf' }),
      'alice-secret-cv.pdf',
    );
    const uploadRes = await fetch(
      `${t.base}/applications/${activeApp.id}/files`,
      {
        method: 'POST',
        headers: { cookie: aliceCookie },
        body: form,
      },
    );
    expect(uploadRes.status).toBe(201);

    const recentRejected = (await (
      await t.call(aliceCookie, 'POST', '/applications', {
        company: 'Recent Reject Co',
        position: 'Principal Dev',
        appliedOn: utcDateDaysAgo(20),
        status: 'rejected',
        engagement: 'medium',
      })
    ).json()) as Json;

    const oldClosed = (await (
      await t.call(aliceCookie, 'POST', '/applications', {
        company: 'Old Closed Co',
        position: 'Legacy Dev',
        appliedOn: utcDateDaysAgo(70),
        status: 'closed',
        engagement: 'low',
      })
    ).json()) as Json;
    await t.db
      .update(applications)
      .set({ updatedAt: new Date(Date.now() - 60 * 86_400_000) })
      .where(eq(applications.id, oldClosed.id));

    const bobApp = (await (
      await t.call(bobCookie, 'POST', '/applications', {
        company: 'Bob Private Co',
        position: 'Secret Role',
        appliedOn: utcDateDaysAgo(1),
        status: 'offer',
        engagement: 'high',
        notes: 'Bob confidential notes',
      })
    ).json()) as Json;
    await t.call(bobCookie, 'POST', `/applications/${bobApp.id}/history`, {
      occurredOn: utcDateDaysAgo(1),
      content: 'Bob secret history',
    });

    const res = await getDigest(aliceKey);
    expect(res.status).toBe(200);
    const body = (await res.json()) as DigestResponse;

    expect(body.summary.totalApplications).toBe(4);
    expect(body.summary.activeCount).toBe(2);
    expect(body.summary.byStatus).toEqual({
      no_response: 1,
      in_progress: 1,
      offer: 0,
      rejected: 1,
      closed: 1,
    });
    expect(body.summary.attentionSignals.followUpWindowCount).toBe(1);

    const returnedIds = body.applications.map((a) => a.id);
    expect(returnedIds).toContain(followUpApp.id);
    expect(returnedIds).toContain(activeApp.id);
    expect(returnedIds).toContain(recentRejected.id);
    expect(returnedIds).not.toContain(oldClosed.id);
    expect(returnedIds).not.toContain(bobApp.id);

    const acme = body.applications.find((a) => a.id === activeApp.id);
    expect(acme).not.toHaveProperty('jobDescription');
    expect(acme).not.toHaveProperty('files');
    expect(acme).not.toHaveProperty('userId');
    expect(acme?.links).toEqual([
      { label: 'Engineering blog', url: 'https://acme.example.com/eng' },
    ]);
    expect(acme?.signals).toEqual(
      expect.arrayContaining(['active_in_window', 'upcoming_event']),
    );
    expect(acme?.history).toEqual([
      {
        occurredOn: utcDateDaysAgo(10),
        content: 'Initial screening call',
        isInWindow: false,
      },
      {
        occurredOn: utcDateDaysAgo(2),
        content: 'Technical task submitted',
        isInWindow: true,
      },
      {
        occurredOn: utcDateDaysAhead(3),
        content: 'Final system design interview',
        isInWindow: false,
      },
    ]);

    expect(body.recentTimeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'upcoming_event',
          applicationId: activeApp.id,
          content: 'Final system design interview',
        }),
      ]),
    );

    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain('alice-secret-cv.pdf');
    expect(serialized).not.toContain('storageKey');
    expect(serialized).not.toContain(t.users.alice.id);
    expect(serialized).not.toContain(t.users.alice.email);
    expect(serialized).not.toContain('Bob Private Co');
    expect(serialized).not.toContain('Bob secret history');

    const withJdRes = await getDigest(aliceKey, 'includeJobDescriptions=true');
    expect(withJdRes.status).toBe(200);
    const withJdBody = (await withJdRes.json()) as DigestResponse;
    expect(
      withJdBody.applications.find((a) => a.id === activeApp.id)
        ?.jobDescription,
    ).toBe('Detailed markdown JD for Acme');
  });
});
