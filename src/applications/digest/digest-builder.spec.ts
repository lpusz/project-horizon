import { buildDigestResponse, computeWindowBounds } from './digest-builder.js';
import type { RawDigestData } from './digest.types.js';

const NOW = new Date('2026-12-07T07:00:00.000Z'); // Monday

const emptyData = (): RawDigestData => ({
  counts: {
    total: 0,
    no_response: 0,
    in_progress: 0,
    offer: 0,
    rejected: 0,
    closed: 0,
    reachedProcessInWindow: 0,
  },
  applications: [],
  history: [],
  links: [],
});

describe('digest-builder', () => {
  it('builds zeroed summary and empty arrays when user has no applications', () => {
    const bounds = computeWindowBounds(NOW, 7);
    const result = buildDigestResponse(emptyData(), bounds, {
      days: 7,
      staleAfterDays: 30,
      includeJobDescriptions: false,
    });

    expect(result).toEqual({
      meta: {
        generatedAt: '2026-12-07T07:00:00.000Z',
        referenceDate: '2026-12-07',
        referenceWeekday: 'Monday',
        window: {
          days: 7,
          fromDate: '2026-11-30',
          toDate: '2026-12-07',
        },
      },
      summary: {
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
      },
      applications: [],
      recentTimeline: [],
    });
  });

  it('computes deterministic signals, boundaries, timeline events, and optional jobDescription', () => {
    const bounds = computeWindowBounds(NOW, 7);
    const data: RawDigestData = {
      counts: {
        total: 7,
        no_response: 3,
        in_progress: 2,
        offer: 0,
        rejected: 1,
        closed: 1,
        reachedProcessInWindow: 1,
      },
      applications: [
        {
          id: 'app-new',
          company: 'Alpha Corp',
          position: 'Staff Engineer',
          appliedOn: '2026-12-05', // 2 days ago -> new_in_window
          status: 'no_response',
          engagement: 'high',
          positionCategory: 'employee',
          salary: 30000,
          employmentTypes: ['b2b'],
          workModes: ['remote'],
          jobUrl: 'https://example.com/1',
          jobDescription: 'Full JD text',
          notes: 'New app note',
          reachedProcessAt: null,
        },
        {
          id: 'app-followup',
          company: 'Beta Corp',
          position: 'Tech Lead',
          appliedOn: '2026-11-23', // exactly 14 days ago -> follow_up_window
          status: 'no_response',
          engagement: 'medium',
          positionCategory: 'manager',
          salary: null,
          employmentTypes: [],
          workModes: [],
          jobUrl: null,
          jobDescription: '',
          notes: '',
          reachedProcessAt: null,
        },
        {
          id: 'app-stale',
          company: 'Gamma Corp',
          position: 'EM',
          appliedOn: '2026-11-06', // 31 days ago (> 30) -> stale_no_response
          status: 'no_response',
          engagement: 'low',
          positionCategory: null,
          salary: null,
          employmentTypes: [],
          workModes: [],
          jobUrl: null,
          jobDescription: '',
          notes: '',
          reachedProcessAt: null,
        },
        {
          id: 'app-silent-future',
          company: 'Delta Corp',
          position: 'VP Eng',
          appliedOn: '2026-11-15',
          status: 'in_progress',
          engagement: 'high',
          positionCategory: 'manager',
          salary: 40000,
          employmentTypes: ['uop'],
          workModes: ['hybrid'],
          jobUrl: null,
          jobDescription: 'Secret JD',
          notes: 'Waiting after screening',
          reachedProcessAt: new Date('2026-11-20T12:00:00.000Z'),
        },
        {
          id: 'app-active',
          company: 'Epsilon Corp',
          position: 'Principal',
          appliedOn: '2026-11-20',
          status: 'in_progress',
          engagement: 'high',
          positionCategory: 'employee',
          salary: null,
          employmentTypes: [],
          workModes: [],
          jobUrl: null,
          jobDescription: '',
          notes: '',
          reachedProcessAt: new Date('2026-12-03T10:00:00.000Z'),
        },
        {
          id: 'app-rejected',
          company: 'Zeta Corp',
          position: 'Backend',
          appliedOn: '2026-11-25',
          status: 'rejected',
          engagement: 'medium',
          positionCategory: null,
          salary: null,
          employmentTypes: [],
          workModes: [],
          jobUrl: null,
          jobDescription: '',
          notes: '',
          reachedProcessAt: null,
        },
      ],
      history: [
        {
          applicationId: 'app-silent-future',
          occurredOn: '2026-11-28', // 9 days ago (> 7) -> silent_in_progress
          content: 'Screening call',
        },
        {
          applicationId: 'app-silent-future',
          occurredOn: '2026-12-10', // future -> upcoming_event, must NOT reset lastActivityOn
          content: 'Tech interview scheduled',
        },
        {
          applicationId: 'app-active',
          occurredOn: '2026-12-03',
          content: 'HR feedback received',
        },
        {
          applicationId: 'app-rejected',
          occurredOn: '2026-12-04',
          content: 'Position filled internally',
        },
      ],
      links: [
        {
          applicationId: 'app-active',
          label: 'Company page',
          url: 'https://epsilon.example.com',
        },
      ],
    };

    const withoutJd = buildDigestResponse(data, bounds, {
      days: 7,
      staleAfterDays: 30,
      includeJobDescriptions: false,
    });

    expect(withoutJd.applications[0]).not.toHaveProperty('jobDescription');
    expect(withoutJd.applications.map((a) => a.signals)).toEqual([
      ['new_in_window'],
      ['follow_up_window'],
      ['stale_no_response'],
      ['upcoming_event', 'silent_in_progress'],
      ['active_in_window'],
      ['active_in_window', 'closed_in_window'],
    ]);

    const delta = withoutJd.applications.find(
      (a) => a.id === 'app-silent-future',
    );
    expect(delta?.lastActivityOn).toBe('2026-11-28');
    expect(delta?.daysSinceLastActivity).toBe(9);
    expect(delta?.reachedProcessAt).toBe('2026-11-20');

    expect(withoutJd.summary).toEqual({
      totalApplications: 7,
      activeCount: 5,
      byStatus: {
        no_response: 3,
        in_progress: 2,
        offer: 0,
        rejected: 1,
        closed: 1,
      },
      windowActivity: {
        newApplicationsCount: 1,
        historyEntriesCount: 2,
        reachedProcessCount: 1,
        finishedCount: 1,
      },
      attentionSignals: {
        followUpWindowCount: 1,
        staleNoResponseCount: 1,
        silentInProgressCount: 1,
      },
    });

    expect(withoutJd.recentTimeline).toEqual([
      {
        occurredOn: '2026-12-03',
        type: 'history_entry',
        applicationId: 'app-active',
        company: 'Epsilon Corp',
        position: 'Principal',
        status: 'in_progress',
        content: 'HR feedback received',
      },
      {
        occurredOn: '2026-12-04',
        type: 'history_entry',
        applicationId: 'app-rejected',
        company: 'Zeta Corp',
        position: 'Backend',
        status: 'rejected',
        content: 'Position filled internally',
      },
      {
        occurredOn: '2026-12-05',
        type: 'applied',
        applicationId: 'app-new',
        company: 'Alpha Corp',
        position: 'Staff Engineer',
        status: 'no_response',
        content: null,
      },
      {
        occurredOn: '2026-12-10',
        type: 'upcoming_event',
        applicationId: 'app-silent-future',
        company: 'Delta Corp',
        position: 'VP Eng',
        status: 'in_progress',
        content: 'Tech interview scheduled',
      },
    ]);

    const withJd = buildDigestResponse(data, bounds, {
      days: 7,
      staleAfterDays: 30,
      includeJobDescriptions: true,
    });
    expect(withJd.applications[0]?.jobDescription).toBe('Full JD text');
  });
});
