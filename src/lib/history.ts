// Aggregations of the practice log for the History view. Pure, unit-tested.
// Days are local-date strings 'YYYY-MM-DD'; session dates are local ISO strings.
import type { Session } from './library';

export function dayKey(isoLocal: string): string {
  return isoLocal.slice(0, 10);
}

function toDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)); // UTC avoids DST surprises in day arithmetic
}

function fromDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const d = toDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return fromDate(d);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(day: string): number {
  return (toDate(day).getUTCDay() + 6) % 7;
}

export function minutesByDay(sessions: Session[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of sessions) {
    const k = dayKey(s.date);
    map.set(k, (map.get(k) ?? 0) + s.minutes);
  }
  return map;
}

export function sessionsOnDay(sessions: Session[], day: string): Session[] {
  return sessions.filter((s) => dayKey(s.date) === day).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Weeks (Monday first) covering the month; days outside the month are null. `month` is 1-based. */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = Array(weekdayIndex(first)).fill(null);
  for (let i = 0; i < daysInMonth; i++) cells.push(addDays(first, i));
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/**
 * Consecutive practice days up to today. If today has no practice yet, the streak
 * counted up to yesterday is still alive.
 */
export function currentStreak(byDay: Map<string, number>, today: string): number {
  let day = byDay.get(today) ? today : addDays(today, -1);
  let n = 0;
  while (byDay.get(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

export function sumBetween(byDay: Map<string, number>, from: string, to: string): number {
  let sum = 0;
  for (const [day, min] of byDay) if (day >= from && day <= to) sum += min;
  return sum;
}

export function weekMinutes(byDay: Map<string, number>, today: string): number {
  return sumBetween(byDay, addDays(today, -weekdayIndex(today)), today);
}

export function monthMinutes(byDay: Map<string, number>, year: number, month: number): number {
  const p = `${year}-${String(month).padStart(2, '0')}`;
  return sumBetween(byDay, `${p}-01`, `${p}-31`);
}

/** Fixed buckets so colors mean the same thing every month: 0, 1–14, 15–29, 30–59, 60+. */
export const INTENSITY_THRESHOLDS = [1, 15, 30, 60] as const;

export function intensity(minutes: number): 0 | 1 | 2 | 3 | 4 {
  let level = 0;
  for (const t of INTENSITY_THRESHOLDS) if (minutes >= t) level += 1;
  return level as 0 | 1 | 2 | 3 | 4;
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
