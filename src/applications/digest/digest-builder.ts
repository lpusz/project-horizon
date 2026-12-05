import {
  buildMeta,
  buildRecentTimeline,
  buildSummary,
} from './digest-summary.js';
import type {
  DigestApplication,
  DigestHistoryEntry,
  DigestLink,
  DigestQuery,
  DigestResponse,
  DigestSignal,
  RawDigestApplication,
  RawDigestData,
  RawDigestHistoryEntry,
  RawDigestLink,
} from './digest.types.js';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const DAY_MS = 86_400_000;

export type DigestWindowBounds = {
  generatedAt: string;
  referenceDate: string;
  referenceWeekday: string;
  fromDate: string;
  toDate: string;
  fromTimestamp: Date;
  toExclusiveTimestamp: Date;
};

const utcDateString = (date: Date): string => date.toISOString().slice(0, 10);

const utcDateDaysAgo = (now: Date, days: number): string =>
  utcDateString(
    new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - days,
      ),
    ),
  );

const calendarDaysBetween = (fromDate: string, toDate: string): number => {
  const fromMs = Date.parse(`${fromDate}T00:00:00.000Z`);
  const toMs = Date.parse(`${toDate}T00:00:00.000Z`);
  return Math.round((toMs - fromMs) / DAY_MS);
};

export function computeWindowBounds(
  now: Date,
  days: number,
): DigestWindowBounds {
  const referenceDate = utcDateString(now);
  const fromDate = utcDateDaysAgo(now, days);
  const toExclusiveTimestamp = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );

  return {
    generatedAt: now.toISOString(),
    referenceDate,
    referenceWeekday: WEEKDAYS[now.getUTCDay()] ?? 'Monday',
    fromDate,
    toDate: referenceDate,
    fromTimestamp: new Date(`${fromDate}T00:00:00.000Z`),
    toExclusiveTimestamp,
  };
}

function groupHistory(
  entries: RawDigestHistoryEntry[],
  fromDate: string,
  toDate: string,
): Map<string, DigestHistoryEntry[]> {
  const map = new Map<string, DigestHistoryEntry[]>();
  for (const entry of entries) {
    const list = map.get(entry.applicationId) ?? [];
    list.push({
      occurredOn: entry.occurredOn,
      content: entry.content,
      isInWindow: entry.occurredOn >= fromDate && entry.occurredOn <= toDate,
    });
    map.set(entry.applicationId, list);
  }
  return map;
}

function groupLinks(links: RawDigestLink[]): Map<string, DigestLink[]> {
  const map = new Map<string, DigestLink[]>();
  for (const link of links) {
    const list = map.get(link.applicationId) ?? [];
    list.push({ label: link.label, url: link.url });
    map.set(link.applicationId, list);
  }
  return map;
}

function resolveLastActivityOn(
  appliedOn: string,
  history: DigestHistoryEntry[],
  referenceDate: string,
): string {
  let latest = appliedOn;
  for (const entry of history) {
    if (entry.occurredOn <= referenceDate && entry.occurredOn > latest) {
      latest = entry.occurredOn;
    }
  }
  return latest;
}

function computeSignals(
  app: RawDigestApplication,
  history: DigestHistoryEntry[],
  daysSinceApplied: number,
  daysSinceLastActivity: number,
  bounds: DigestWindowBounds,
  query: DigestQuery,
): DigestSignal[] {
  const isNoResponse = app.status === 'no_response';
  const rules: ReadonlyArray<readonly [DigestSignal, boolean]> = [
    ['new_in_window', app.appliedOn >= bounds.fromDate],
    ['active_in_window', history.some((entry) => entry.isInWindow)],
    [
      'upcoming_event',
      history.some((entry) => entry.occurredOn > bounds.toDate),
    ],
    [
      'follow_up_window',
      isNoResponse &&
        daysSinceApplied >= 14 &&
        daysSinceApplied <= query.staleAfterDays,
    ],
    [
      'stale_no_response',
      isNoResponse && daysSinceApplied > query.staleAfterDays,
    ],
    [
      'silent_in_progress',
      app.status === 'in_progress' && daysSinceLastActivity > query.days,
    ],
    ['closed_in_window', app.status === 'rejected' || app.status === 'closed'],
  ];
  return rules.filter(([, active]) => active).map(([signal]) => signal);
}

function computeApplicationMetrics(
  app: RawDigestApplication,
  history: DigestHistoryEntry[],
  bounds: DigestWindowBounds,
  query: DigestQuery,
) {
  const daysSinceApplied = Math.max(
    0,
    calendarDaysBetween(app.appliedOn, bounds.referenceDate),
  );
  const lastActivityOn = resolveLastActivityOn(
    app.appliedOn,
    history,
    bounds.referenceDate,
  );
  const daysSinceLastActivity = Math.max(
    0,
    calendarDaysBetween(lastActivityOn, bounds.referenceDate),
  );
  const signals = computeSignals(
    app,
    history,
    daysSinceApplied,
    daysSinceLastActivity,
    bounds,
    query,
  );
  return { daysSinceApplied, lastActivityOn, daysSinceLastActivity, signals };
}

function buildDigestApplication(
  app: RawDigestApplication,
  history: DigestHistoryEntry[],
  links: DigestLink[],
  bounds: DigestWindowBounds,
  query: DigestQuery,
): DigestApplication {
  const metrics = computeApplicationMetrics(app, history, bounds, query);
  return {
    id: app.id,
    company: app.company,
    position: app.position,
    status: app.status,
    engagement: app.engagement,
    appliedOn: app.appliedOn,
    daysSinceApplied: metrics.daysSinceApplied,
    reachedProcessAt: app.reachedProcessAt
      ? utcDateString(app.reachedProcessAt)
      : null,
    positionCategory: app.positionCategory,
    salary: app.salary,
    employmentTypes: app.employmentTypes,
    workModes: app.workModes,
    jobUrl: app.jobUrl,
    notes: app.notes,
    ...(query.includeJobDescriptions
      ? { jobDescription: app.jobDescription }
      : {}),
    links,
    lastActivityOn: metrics.lastActivityOn,
    daysSinceLastActivity: metrics.daysSinceLastActivity,
    signals: metrics.signals,
    history,
  };
}

export function buildDigestResponse(
  data: RawDigestData,
  bounds: DigestWindowBounds,
  query: DigestQuery,
): DigestResponse {
  const historyByApp = groupHistory(
    data.history,
    bounds.fromDate,
    bounds.toDate,
  );
  const linksByApp = groupLinks(data.links);

  const applications = data.applications.map((app) =>
    buildDigestApplication(
      app,
      historyByApp.get(app.id) ?? [],
      linksByApp.get(app.id) ?? [],
      bounds,
      query,
    ),
  );

  const recentTimeline = buildRecentTimeline(applications, bounds);

  return {
    meta: buildMeta(bounds, query.days),
    summary: buildSummary(data, applications, recentTimeline),
    applications,
    recentTimeline,
  };
}
