import type {
  DigestApplication,
  DigestMeta,
  DigestSignal,
  DigestSummary,
  DigestTimelineEvent,
  DigestTimelineEventType,
  RawDigestData,
} from './digest.types.js';
import type { DigestWindowBounds } from './digest-builder.js';

const EVENT_TYPE_ORDER: Record<DigestTimelineEventType, number> = {
  applied: 0,
  history_entry: 1,
  upcoming_event: 2,
};

function collectApplicationEvents(
  app: DigestApplication,
  bounds: DigestWindowBounds,
): DigestTimelineEvent[] {
  const events: DigestTimelineEvent[] = [];
  if (app.appliedOn >= bounds.fromDate && app.appliedOn <= bounds.toDate) {
    events.push({
      occurredOn: app.appliedOn,
      type: 'applied',
      applicationId: app.id,
      company: app.company,
      position: app.position,
      status: app.status,
      content: null,
    });
  }
  for (const entry of app.history) {
    if (!entry.isInWindow && entry.occurredOn <= bounds.toDate) continue;
    events.push({
      occurredOn: entry.occurredOn,
      type:
        entry.occurredOn > bounds.toDate ? 'upcoming_event' : 'history_entry',
      applicationId: app.id,
      company: app.company,
      position: app.position,
      status: app.status,
      content: entry.content,
    });
  }
  return events;
}

export function buildRecentTimeline(
  applications: DigestApplication[],
  bounds: DigestWindowBounds,
): DigestTimelineEvent[] {
  const events = applications.flatMap((app) =>
    collectApplicationEvents(app, bounds),
  );
  return events.sort((a, b) => {
    if (a.occurredOn !== b.occurredOn) {
      return a.occurredOn < b.occurredOn ? -1 : 1;
    }
    const orderDiff = EVENT_TYPE_ORDER[a.type] - EVENT_TYPE_ORDER[b.type];
    return orderDiff !== 0 ? orderDiff : a.company.localeCompare(b.company);
  });
}

function countWithSignal(
  applications: DigestApplication[],
  signal: DigestSignal,
): number {
  let count = 0;
  for (const app of applications) {
    if (app.signals.includes(signal)) count += 1;
  }
  return count;
}

export function buildSummary(
  data: RawDigestData,
  applications: DigestApplication[],
  recentTimeline: DigestTimelineEvent[],
): DigestSummary {
  const { counts } = data;
  const activeCount = counts.no_response + counts.in_progress + counts.offer;
  const historyEntriesCount = recentTimeline.filter(
    (event) => event.type === 'history_entry',
  ).length;

  return {
    totalApplications: counts.total,
    activeCount,
    byStatus: {
      no_response: counts.no_response,
      in_progress: counts.in_progress,
      offer: counts.offer,
      rejected: counts.rejected,
      closed: counts.closed,
    },
    windowActivity: {
      newApplicationsCount: countWithSignal(applications, 'new_in_window'),
      historyEntriesCount,
      reachedProcessCount: counts.reachedProcessInWindow,
      finishedCount: countWithSignal(applications, 'closed_in_window'),
    },
    attentionSignals: {
      followUpWindowCount: countWithSignal(applications, 'follow_up_window'),
      staleNoResponseCount: countWithSignal(applications, 'stale_no_response'),
      silentInProgressCount: countWithSignal(
        applications,
        'silent_in_progress',
      ),
    },
  };
}

export function buildMeta(
  bounds: DigestWindowBounds,
  days: number,
): DigestMeta {
  return {
    generatedAt: bounds.generatedAt,
    referenceDate: bounds.referenceDate,
    referenceWeekday: bounds.referenceWeekday,
    window: {
      days,
      fromDate: bounds.fromDate,
      toDate: bounds.toDate,
    },
  };
}
