import { TimelineApplication } from '../data/timeline.types';
import {
  addDaysIso,
  buildTimelineAxis,
  buildTimelineRow,
  classifyNoResponsePhase,
  computeTimelineBounds,
  diffDaysIso,
} from './timeline-geometry';

const makeApp = (overrides: Partial<TimelineApplication> = {}): TimelineApplication => ({
  id: 'app-1',
  company: 'Acme Corp',
  position: 'Senior Engineer',
  appliedOn: '2026-11-20',
  status: 'no_response',
  engagement: 'high',
  reachedProcessAt: null,
  updatedAt: '2026-11-22T12:00:00.000Z',
  history: [],
  ...overrides,
});

describe('timeline-geometry', () => {
  const today = '2026-12-04';

  it('computes calendar-date arithmetic without timezone drift', () => {
    expect(addDaysIso('2026-11-20', 14)).toBe('2026-12-04');
    expect(addDaysIso('2026-11-20', 30)).toBe('2026-12-20');
    expect(diffDaysIso('2026-11-20', '2026-12-04')).toBe(14);
    expect(diffDaysIso('2026-12-04', '2026-12-10')).toBe(6);
  });

  it('classifies no_response phases at day 5 (waiting), day 18 (follow_up), and day 35 (stale)', () => {
    expect(classifyNoResponsePhase(5)).toBe('waiting');
    expect(classifyNoResponsePhase(13)).toBe('waiting');
    expect(classifyNoResponsePhase(14)).toBe('follow_up');
    expect(classifyNoResponsePhase(18)).toBe('follow_up');
    expect(classifyNoResponsePhase(30)).toBe('follow_up');
    expect(classifyNoResponsePhase(35)).toBe('stale');
  });

  it('builds phased segments for no_response waiting, follow-up, and stale (>30d)', () => {
    const waitingApp = makeApp({ appliedOn: addDaysIso(today, -5) });
    const waitingRow = buildTimelineRow(waitingApp, '2026-10-01', today, 'day');
    expect(waitingRow.noResponsePhase).toBe('waiting');
    expect(waitingRow.segments.map((s) => s.kind)).toEqual(['waiting', 'follow_up']);
    expect(waitingRow.followUpMarkerPx).not.toBeNull();
    expect(waitingRow.expiryMarkerPx).not.toBeNull();

    const staleApp = makeApp({ appliedOn: addDaysIso(today, -35) });
    const staleRow = buildTimelineRow(staleApp, '2026-10-01', today, 'day');
    expect(staleRow.noResponsePhase).toBe('stale');
    expect(staleRow.segments.map((s) => s.kind)).toEqual(['waiting', 'follow_up', 'stale']);
  });

  it('groups same-day history milestones and marks future dates', () => {
    const app = makeApp({
      status: 'in_progress',
      appliedOn: '2026-11-20',
      reachedProcessAt: '2026-11-24T10:00:00.000Z',
      history: [
        { id: 'h1', occurredOn: '2026-11-25', content: 'Phone screen' },
        { id: 'h2', occurredOn: '2026-11-25', content: 'Homework sent' },
        { id: 'h3', occurredOn: '2026-12-12', content: 'Final interview' },
      ],
    });
    const row = buildTimelineRow(app, '2026-11-01', today, 'day');
    expect(row.milestones).toHaveLength(2);
    expect(row.milestones[0]?.dateIso).toBe('2026-11-25');
    expect(row.milestones[0]?.entries).toHaveLength(2);
    expect(row.milestones[0]?.isFuture).toBe(false);
    expect(row.milestones[1]?.dateIso).toBe('2026-12-12');
    expect(row.milestones[1]?.isFuture).toBe(true);
    expect(row.reachedProcessMarkerPx).not.toBeNull();
  });

  it('clamps finite bars for closed/rejected applications so end is never before appliedOn', () => {
    const app = makeApp({
      status: 'closed',
      appliedOn: '2026-11-20',
      updatedAt: '2026-11-10T10:00:00.000Z',
    });
    const row = buildTimelineRow(app, '2026-11-01', today, 'day');
    expect(row.segments).toHaveLength(1);
    expect(row.segments[0]?.kind).toBe('closed');
    expect(row.segments[0]?.widthPx).toBeGreaterThan(0);
  });

  it('builds axis ticks for day, week, and month zooms with weekend shading in day zoom', () => {
    const bounds = computeTimelineBounds([makeApp()], today);
    const dayAxis = buildTimelineAxis(bounds.startIso, bounds.endIso, today, 'day');
    expect(dayAxis.ticks.some((t) => t.isWeekend)).toBe(true);
    expect(dayAxis.ticks.some((t) => t.isToday)).toBe(true);

    const weekAxis = buildTimelineAxis(bounds.startIso, bounds.endIso, today, 'week');
    expect(weekAxis.totalWidthPx).toBeLessThan(dayAxis.totalWidthPx);

    const monthAxis = buildTimelineAxis(bounds.startIso, bounds.endIso, today, 'month');
    expect(monthAxis.totalWidthPx).toBeLessThan(weekAxis.totalWidthPx);
  });
});
