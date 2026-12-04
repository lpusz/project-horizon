import {
  NoResponsePhase,
  TimelineApplication,
  TimelineHistoryEntry,
  TimelineZoom,
} from '../data/timeline.types';

export const FOLLOW_UP_DAY = 14;
export const EXPIRY_DAY = 30;

export const ZOOM_PX_PER_DAY: Record<TimelineZoom, number> = {
  day: 28,
  week: 10,
  month: 4,
};

const MS_PER_DAY = 86_400_000;

const pad = (value: number): string => String(value).padStart(2, '0');

export function isoToDayNumber(iso: string): number {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

export function dayNumberToIso(dayNum: number): string {
  const date = new Date(dayNum * MS_PER_DAY);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDaysIso(iso: string, days: number): string {
  return dayNumberToIso(isoToDayNumber(iso) + days);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  return isoToDayNumber(toIso) - isoToDayNumber(fromIso);
}

export function extractIsoDate(timestampIso: string): string {
  return timestampIso.slice(0, 10);
}

export function classifyNoResponsePhase(elapsedDays: number): NoResponsePhase {
  if (elapsedDays > EXPIRY_DAY) return 'stale';
  if (elapsedDays >= FOLLOW_UP_DAY) return 'follow_up';
  return 'waiting';
}

export type TimelineSegmentKind =
  | 'waiting'
  | 'follow_up'
  | 'stale'
  | 'in_progress'
  | 'offer'
  | 'rejected'
  | 'closed';

export type TimelineSegment = {
  kind: TimelineSegmentKind;
  leftPx: number;
  widthPx: number;
};

export type TimelineMilestoneGroup = {
  dateIso: string;
  leftPx: number;
  isFuture: boolean;
  entries: TimelineHistoryEntry[];
};

export type MobileLifecycleProgress = {
  endLabel: '30d' | 'today' | 'end';
  segments: Array<{ kind: TimelineSegmentKind; leftPct: number; widthPct: number }>;
  day14Pct: number | null;
  day30Pct: number | null;
  todayPct: number | null;
  milestones: Array<{ dateIso: string; pct: number; count: number; isFuture: boolean }>;
  latestHistory: TimelineHistoryEntry | null;
};

export type TimelineRowModel = {
  app: TimelineApplication;
  elapsedDays: number;
  followUpIso: string;
  expiryIso: string;
  noResponsePhase: NoResponsePhase | null;
  urgencyRank: number;
  barLeftPx: number;
  barWidthPx: number;
  segments: TimelineSegment[];
  followUpMarkerPx: number | null;
  expiryMarkerPx: number | null;
  reachedProcessMarkerPx: number | null;
  milestones: TimelineMilestoneGroup[];
  mobile: MobileLifecycleProgress;
};

export type TimelineAxisGroup = {
  key: string;
  label: string;
  leftPx: number;
  widthPx: number;
};

export type TimelineAxisTick = {
  key: string;
  label: string;
  subLabel: string;
  leftPx: number;
  widthPx: number;
  isWeekend: boolean;
  isToday: boolean;
};

export type TimelineAxis = {
  rangeStartIso: string;
  rangeEndIso: string;
  totalDays: number;
  totalWidthPx: number;
  todayPx: number;
  groups: TimelineAxisGroup[];
  ticks: TimelineAxisTick[];
};

const MONTH_NAMES_PL = [
  'Sty',
  'Lut',
  'Mar',
  'Kwi',
  'Maj',
  'Cze',
  'Lip',
  'Sie',
  'Wrz',
  'Paź',
  'Lis',
  'Gru',
];

const WEEKDAY_SHORT_PL = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb'];

export function computeTimelineBounds(
  items: readonly TimelineApplication[],
  todayIso: string,
): { startIso: string; endIso: string } {
  const todayDay = isoToDayNumber(todayIso);
  let minDay = todayDay - 45;
  let maxDay = todayDay + 35;

  for (const app of items) {
    const appliedDay = isoToDayNumber(app.appliedOn);
    if (appliedDay - 7 < minDay) minDay = appliedDay - 7;

    if (app.status === 'no_response') {
      const expiryDay = appliedDay + EXPIRY_DAY + 7;
      if (expiryDay > maxDay) maxDay = expiryDay;
    }

    for (const entry of app.history) {
      const entryDay = isoToDayNumber(entry.occurredOn);
      if (entryDay - 7 < minDay) minDay = entryDay - 7;
      if (entryDay + 14 > maxDay) maxDay = entryDay + 14;
    }
  }

  return {
    startIso: dayNumberToIso(minDay),
    endIso: dayNumberToIso(maxDay),
  };
}

function buildMonthGroups(startDay: number, endDay: number, pxPerDay: number): TimelineAxisGroup[] {
  const groups: TimelineAxisGroup[] = [];
  let cursor = startDay;

  while (cursor <= endDay) {
    const date = new Date(cursor * MS_PER_DAY);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const nextMonthDay = Math.floor(Date.UTC(year, month + 1, 1) / MS_PER_DAY);
    const spanEnd = Math.min(endDay, nextMonthDay - 1);
    const days = spanEnd - cursor + 1;

    groups.push({
      key: `${year}-${pad(month + 1)}`,
      label: `${MONTH_NAMES_PL[month]} ${year}`,
      leftPx: (cursor - startDay) * pxPerDay,
      widthPx: days * pxPerDay,
    });
    cursor = spanEnd + 1;
  }

  return groups;
}

function buildDayTicks(
  startDay: number,
  endDay: number,
  todayDay: number,
  pxPerDay: number,
): TimelineAxisTick[] {
  const ticks: TimelineAxisTick[] = [];
  for (let day = startDay; day <= endDay; day++) {
    const date = new Date(day * MS_PER_DAY);
    const weekday = date.getUTCDay();
    ticks.push({
      key: dayNumberToIso(day),
      label: String(date.getUTCDate()),
      subLabel: WEEKDAY_SHORT_PL[weekday] ?? '',
      leftPx: (day - startDay) * pxPerDay,
      widthPx: pxPerDay,
      isWeekend: weekday === 0 || weekday === 6,
      isToday: day === todayDay,
    });
  }
  return ticks;
}

function buildWeekTicks(
  startDay: number,
  endDay: number,
  todayDay: number,
  pxPerDay: number,
): TimelineAxisTick[] {
  const ticks: TimelineAxisTick[] = [];
  let cursor = startDay;
  // Align to Monday (UTC day 1)
  const firstDow = new Date(cursor * MS_PER_DAY).getUTCDay();
  const offsetToMonday = firstDow === 0 ? -6 : 1 - firstDow;
  cursor += offsetToMonday;

  while (cursor <= endDay) {
    const spanStart = Math.max(startDay, cursor);
    const spanEnd = Math.min(endDay, cursor + 6);
    const date = new Date(spanStart * MS_PER_DAY);
    const widthPx = (spanEnd - spanStart + 1) * pxPerDay;
    ticks.push({
      key: dayNumberToIso(spanStart),
      label: `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}`,
      subLabel: '',
      leftPx: (spanStart - startDay) * pxPerDay,
      widthPx,
      isWeekend: false,
      isToday: todayDay >= spanStart && todayDay <= spanEnd,
    });
    cursor += 7;
  }
  return ticks;
}

function buildMonthTicks(
  startDay: number,
  endDay: number,
  todayDay: number,
  pxPerDay: number,
): TimelineAxisTick[] {
  return buildMonthGroups(startDay, endDay, pxPerDay).map((group) => {
    const startOffsetDays = Math.round(group.leftPx / pxPerDay);
    const spanDays = Math.round(group.widthPx / pxPerDay);
    const spanStart = startDay + startOffsetDays;
    const spanEnd = spanStart + spanDays - 1;
    return {
      key: group.key,
      label: group.label,
      subLabel: '',
      leftPx: group.leftPx,
      widthPx: group.widthPx,
      isWeekend: false,
      isToday: todayDay >= spanStart && todayDay <= spanEnd,
    };
  });
}

export function buildTimelineAxis(
  rangeStartIso: string,
  rangeEndIso: string,
  todayIso: string,
  zoom: TimelineZoom,
): TimelineAxis {
  const startDay = isoToDayNumber(rangeStartIso);
  const endDay = isoToDayNumber(rangeEndIso);
  const todayDay = isoToDayNumber(todayIso);
  const pxPerDay = ZOOM_PX_PER_DAY[zoom];
  const totalDays = endDay - startDay + 1;

  const groups = zoom === 'month' ? [] : buildMonthGroups(startDay, endDay, pxPerDay);
  const ticks =
    zoom === 'day'
      ? buildDayTicks(startDay, endDay, todayDay, pxPerDay)
      : zoom === 'week'
        ? buildWeekTicks(startDay, endDay, todayDay, pxPerDay)
        : buildMonthTicks(startDay, endDay, todayDay, pxPerDay);

  return {
    rangeStartIso,
    rangeEndIso,
    totalDays,
    totalWidthPx: totalDays * pxPerDay,
    todayPx: (todayDay - startDay + 0.5) * pxPerDay,
    groups,
    ticks,
  };
}

function groupMilestones(
  entries: readonly TimelineHistoryEntry[],
  startDay: number,
  todayDay: number,
  pxPerDay: number,
): TimelineMilestoneGroup[] {
  const byDate = new Map<string, TimelineHistoryEntry[]>();
  for (const entry of entries) {
    const list = byDate.get(entry.occurredOn) ?? [];
    list.push(entry);
    byDate.set(entry.occurredOn, list);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateIso, grouped]) => {
      const day = isoToDayNumber(dateIso);
      return {
        dateIso,
        leftPx: (day - startDay + 0.5) * pxPerDay,
        isFuture: day > todayDay,
        entries: grouped,
      };
    });
}

function latestHistoryDay(app: TimelineApplication): number | null {
  if (app.history.length === 0) return null;
  let maxDay = isoToDayNumber(app.history[0]!.occurredOn);
  for (const entry of app.history) {
    const day = isoToDayNumber(entry.occurredOn);
    if (day > maxDay) maxDay = day;
  }
  return maxDay;
}

function computeUrgencyRank(
  status: TimelineApplication['status'],
  phase: NoResponsePhase | null,
): number {
  if (status === 'offer') return 0;
  if (status === 'in_progress') return 1;
  if (status === 'no_response') {
    if (phase === 'follow_up') return 2;
    if (phase === 'waiting') return 3;
    return 4;
  }
  if (status === 'rejected') return 5;
  return 6;
}

function buildMobileProgress(
  app: TimelineApplication,
  appliedDay: number,
  todayDay: number,
  endDay: number,
  milestones: readonly TimelineMilestoneGroup[],
): MobileLifecycleProgress {
  const latestHistory = app.history.length > 0 ? app.history[app.history.length - 1]! : null;
  const clampPct = (value: number): number => Math.max(0, Math.min(100, value));

  if (app.status === 'no_response') {
    const spanDays = Math.max(EXPIRY_DAY, endDay - appliedDay);
    const toPct = (dayOffset: number) => clampPct((dayOffset / spanDays) * 100);
    const segments: MobileLifecycleProgress['segments'] = [
      { kind: 'waiting', leftPct: 0, widthPct: toPct(FOLLOW_UP_DAY) },
      {
        kind: 'follow_up',
        leftPct: toPct(FOLLOW_UP_DAY),
        widthPct: toPct(EXPIRY_DAY) - toPct(FOLLOW_UP_DAY),
      },
    ];
    if (spanDays > EXPIRY_DAY) {
      segments.push({
        kind: 'stale',
        leftPct: toPct(EXPIRY_DAY),
        widthPct: 100 - toPct(EXPIRY_DAY),
      });
    }
    return {
      endLabel: spanDays > EXPIRY_DAY ? 'today' : '30d',
      segments,
      day14Pct: toPct(FOLLOW_UP_DAY),
      day30Pct: toPct(EXPIRY_DAY),
      todayPct: todayDay >= appliedDay ? toPct(todayDay - appliedDay) : null,
      milestones: milestones.map((m) => ({
        dateIso: m.dateIso,
        pct: toPct(isoToDayNumber(m.dateIso) - appliedDay),
        count: m.entries.length,
        isFuture: m.isFuture,
      })),
      latestHistory,
    };
  }

  const spanDays = Math.max(1, endDay - appliedDay);
  const toPct = (dayOffset: number) => clampPct((dayOffset / spanDays) * 100);
  const isFinished = app.status === 'rejected' || app.status === 'closed';
  return {
    endLabel: isFinished ? 'end' : 'today',
    segments: [{ kind: app.status, leftPct: 0, widthPct: 100 }],
    day14Pct: null,
    day30Pct: null,
    todayPct: !isFinished && todayDay >= appliedDay ? toPct(todayDay - appliedDay) : null,
    milestones: milestones.map((m) => ({
      dateIso: m.dateIso,
      pct: toPct(isoToDayNumber(m.dateIso) - appliedDay),
      count: m.entries.length,
      isFuture: m.isFuture,
    })),
    latestHistory,
  };
}

export function buildTimelineRow(
  app: TimelineApplication,
  rangeStartIso: string,
  todayIso: string,
  zoom: TimelineZoom,
): TimelineRowModel {
  const pxPerDay = ZOOM_PX_PER_DAY[zoom];
  const startDay = isoToDayNumber(rangeStartIso);
  const todayDay = isoToDayNumber(todayIso);
  const appliedDay = isoToDayNumber(app.appliedOn);
  const elapsedDays = todayDay - appliedDay;
  const followUpIso = addDaysIso(app.appliedOn, FOLLOW_UP_DAY);
  const expiryIso = addDaysIso(app.appliedOn, EXPIRY_DAY);
  const maxHistDay = latestHistoryDay(app);
  const milestones = groupMilestones(app.history, startDay, todayDay, pxPerDay);

  const dayToPx = (day: number): number => (day - startDay) * pxPerDay;
  const minBarWidth = Math.max(pxPerDay, 12);

  let segments: TimelineSegment[] = [];
  let followUpMarkerPx: number | null = null;
  let expiryMarkerPx: number | null = null;
  let reachedProcessMarkerPx: number | null = null;
  let noResponsePhase: NoResponsePhase | null = null;
  let endDay = Math.max(appliedDay + 1, todayDay);

  if (app.status === 'no_response') {
    noResponsePhase = classifyNoResponsePhase(elapsedDays);
    const day14 = appliedDay + FOLLOW_UP_DAY;
    const day30 = appliedDay + EXPIRY_DAY;
    followUpMarkerPx = dayToPx(day14);
    expiryMarkerPx = dayToPx(day30);
    endDay = Math.max(day30, todayDay, maxHistDay ?? day30);

    segments = [
      { kind: 'waiting', leftPx: dayToPx(appliedDay), widthPx: FOLLOW_UP_DAY * pxPerDay },
      {
        kind: 'follow_up',
        leftPx: dayToPx(day14),
        widthPx: (EXPIRY_DAY - FOLLOW_UP_DAY) * pxPerDay,
      },
    ];
    if (endDay > day30) {
      segments.push({
        kind: 'stale',
        leftPx: dayToPx(day30),
        widthPx: (endDay - day30) * pxPerDay,
      });
    }
  } else if (app.status === 'in_progress' || app.status === 'offer') {
    endDay = Math.max(appliedDay + 1, todayDay, maxHistDay ?? todayDay);
    segments = [
      {
        kind: app.status,
        leftPx: dayToPx(appliedDay),
        widthPx: Math.max((endDay - appliedDay) * pxPerDay, minBarWidth),
      },
    ];
    if (app.status === 'in_progress' && app.reachedProcessAt) {
      const reachedIso = extractIsoDate(app.reachedProcessAt);
      if (reachedIso !== app.appliedOn) {
        const reachedDay = isoToDayNumber(reachedIso);
        if (reachedDay >= appliedDay && reachedDay <= endDay) {
          reachedProcessMarkerPx = (reachedDay - startDay + 0.5) * pxPerDay;
        }
      }
    }
  } else {
    // rejected or closed: finite bar clamped to >= appliedOn
    const updatedDay = isoToDayNumber(extractIsoDate(app.updatedAt));
    const candidateEnd = maxHistDay !== null && maxHistDay >= appliedDay ? maxHistDay : updatedDay;
    endDay = Math.max(appliedDay + 1, candidateEnd);
    segments = [
      {
        kind: app.status,
        leftPx: dayToPx(appliedDay),
        widthPx: Math.max((endDay - appliedDay) * pxPerDay, minBarWidth),
      },
    ];
  }

  const barLeftPx = segments[0]?.leftPx ?? dayToPx(appliedDay);
  const lastSeg = segments[segments.length - 1];
  const barWidthPx = lastSeg ? lastSeg.leftPx + lastSeg.widthPx - barLeftPx : minBarWidth;

  return {
    app,
    elapsedDays,
    followUpIso,
    expiryIso,
    noResponsePhase,
    urgencyRank: computeUrgencyRank(app.status, noResponsePhase),
    barLeftPx,
    barWidthPx,
    segments,
    followUpMarkerPx,
    expiryMarkerPx,
    reachedProcessMarkerPx,
    milestones,
    mobile: buildMobileProgress(app, appliedDay, todayDay, endDay, milestones),
  };
}
