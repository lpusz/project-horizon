import { daysSince, formatDate, parseLocalDate, relativeDay, todayIso } from './dates';

describe('dates', () => {
  it('counts calendar days from local dates, late in the evening too', () => {
    expect(daysSince('2026-03-29', new Date(2026, 2, 29, 23, 30))).toBe(0);
    expect(daysSince('2026-03-29', new Date(2026, 2, 30, 0, 5))).toBe(1);
  });

  it('is not thrown off by a daylight saving change', () => {
    expect(daysSince('2026-03-28', new Date(2026, 2, 30, 0, 15))).toBe(2);
    expect(daysSince('2026-10-24', new Date(2026, 9, 26, 0, 15))).toBe(2);
  });

  it('parses a date as local midnight, not UTC', () => {
    const date = parseLocalDate('2026-01-05');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
      2026, 0, 5, 0,
    ]);
  });

  it('maps day counts to a translation key', () => {
    expect(relativeDay(0)).toEqual({ key: 'today', count: 0 });
    expect(relativeDay(1)).toEqual({ key: 'yesterday', count: 1 });
    expect(relativeDay(14)).toEqual({ key: 'daysAgo', count: 14 });
    expect(relativeDay(-3)).toEqual({ key: 'inDays', count: 3 });
  });

  it('formats DD.MM.YYYY and builds today as a local ISO date', () => {
    expect(formatDate('2026-01-05')).toBe('05.01.2026');
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
