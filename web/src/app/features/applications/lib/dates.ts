// Calendar dates arrive as `YYYY-MM-DD`. `new Date('2026-03-29')` is UTC midnight, which shows
// up as the previous evening west of Greenwich, so they are always built from local parts.
export function parseLocalDate(iso: string): Date {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

const dayNumber = (date: Date): number =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

export function daysSince(iso: string, today: Date): number {
  return dayNumber(today) - dayNumber(parseLocalDate(iso));
}

export type RelativeDay = {
  key: 'today' | 'yesterday' | 'daysAgo' | 'inDays';
  count: number;
};

export function relativeDay(days: number): RelativeDay {
  if (days === 0) return { key: 'today', count: 0 };
  if (days === 1) return { key: 'yesterday', count: 1 };
  if (days > 1) return { key: 'daysAgo', count: days };
  return { key: 'inDays', count: -days };
}

const pad = (value: number): string => String(value).padStart(2, '0');

export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
