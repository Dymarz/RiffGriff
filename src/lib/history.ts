// Aggregations of the practice log for the History view. Pure, unit-tested.
// Days are local-date strings 'YYYY-MM-DD'; session dates are local ISO strings.
import type { Library, Session, SongEntry, Status } from './library';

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

/** Monday of the week containing `day`. */
export function weekStart(day: string): string {
  return addDays(day, -weekdayIndex(day));
}

/** Whole days from `a` to `b` (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
}

/** Minutes per week for the last `count` weeks (Monday first), oldest first; the last entry is the current week. */
export function weeklyTotals(byDay: Map<string, number>, today: string, count: number): { start: string; minutes: number }[] {
  const current = weekStart(today);
  const out: { start: string; minutes: number }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const start = addDays(current, -7 * i);
    out.push({ start, minutes: sumBetween(byDay, start, addDays(start, 6)) });
  }
  return out;
}

/** Minutes per song within [from, to] (days, inclusive), largest first. */
export function minutesBySong(sessions: Session[], from: string, to: string): { song: string; minutes: number }[] {
  const map = new Map<string, number>();
  for (const s of sessions) {
    const d = dayKey(s.date);
    if (d >= from && d <= to) map.set(s.song, (map.get(s.song) ?? 0) + s.minutes);
  }
  return [...map].map(([song, minutes]) => ({ song, minutes })).sort((a, b) => b.minutes - a.minutes);
}

// ------------------------------------------------------------------ dashboard

/** Selectable time ranges, as a number of weeks ending with the current one. */
export const RANGES = [
  { id: '4w', label: '4 weeks', weeks: 4 },
  { id: '3m', label: '3 months', weeks: 13 },
  { id: '6m', label: '6 months', weeks: 26 },
  { id: '12m', label: '12 months', weeks: 52 },
] as const;
export type RangeId = (typeof RANGES)[number]['id'];

/** First day (a Monday) of a range of `weeks` weeks that ends with the current week. */
export function rangeStart(today: string, weeks: number): string {
  return addDays(weekStart(today), -7 * (weeks - 1));
}

export interface Phase {
  status: Status;
  from: string; // inclusive
  to: string; // exclusive: the day the next phase starts, or the day after `until`
  since: string; // when the phase really started (may be before the range)
}

/**
 * The song's status phases clipped to [from, until]. Songs without a status log
 * have one phase: their current status since they were added.
 */
export function statusPhases(song: SongEntry, from: string, until: string): Phase[] {
  const log = song.statusLog?.length ? song.statusLog : [{ date: song.addedAt, status: song.status }];
  const end = addDays(until, 1);
  const out: Phase[] = [];
  log.forEach((c, i) => {
    const next = i + 1 < log.length ? log[i + 1].date : end;
    const a = c.date < from ? from : c.date;
    const b = next > end ? end : next;
    if (a < b) out.push({ status: c.status, from: a, to: b, since: c.date });
  });
  return out;
}

/** Recorded changes to `status`, newest first. Only real log entries count. */
export function statusChanges(lib: Library, status: Status): { song: string; date: string }[] {
  const out: { song: string; date: string }[] = [];
  for (const [path, song] of Object.entries(lib.songs)) {
    const log = song.statusLog ?? [];
    // The first entry of a log only notes the status the song already had.
    log.forEach((c, i) => {
      if (i > 0 && c.status === status) out.push({ song: path, date: c.date });
    });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.song.localeCompare(b.song)));
}

export interface SongRow {
  path: string;
  minutes: number; // within the range
  sessions: Session[]; // within the range, oldest first
  lastPracticed: string | null; // day of the last session ever
}

const ROW_ORDER: Record<Status, number> = { learning: 0, refresh: 1, mastered: 2, wishlist: 3 };

/**
 * Rows for the song timeline: songs practiced in [from, today], plus every song being
 * learned or refreshed. Learning first, then refresh, mastered, wishlist; within a
 * group the most recently practiced first.
 */
export function songRows(lib: Library, from: string, today: string, existing?: Set<string>): SongRow[] {
  const rows = new Map<string, SongRow>();
  const last = new Map<string, string>();
  for (const s of lib.sessions) {
    const d = dayKey(s.date);
    if ((last.get(s.song) ?? '') < d) last.set(s.song, d);
    if (d < from || d > today || !lib.songs[s.song]) continue;
    const row = rows.get(s.song) ?? { path: s.song, minutes: 0, sessions: [], lastPracticed: null };
    row.minutes += s.minutes;
    row.sessions.push(s);
    rows.set(s.song, row);
  }
  for (const [path, song] of Object.entries(lib.songs)) {
    if ((song.status === 'learning' || song.status === 'refresh') && (!existing || existing.has(path)) && !rows.has(path)) {
      rows.set(path, { path, minutes: 0, sessions: [], lastPracticed: null });
    }
  }
  const out = [...rows.values()];
  for (const r of out) {
    r.lastPracticed = last.get(r.path) ?? null;
    r.sessions.sort((a, b) => (a.date < b.date ? -1 : 1));
  }
  return out.sort(
    (a, b) =>
      ROW_ORDER[lib.songs[a.path].status] - ROW_ORDER[lib.songs[b.path].status] ||
      (b.lastPracticed ?? '').localeCompare(a.lastPracticed ?? '') ||
      a.path.localeCompare(b.path),
  );
}

/** Days a song in progress may rest before it is flagged as going stale. */
export const STALE_DAYS = 14;

export function isStale(status: Status, lastPracticed: string | null, today: string): boolean {
  if (status !== 'learning' && status !== 'refresh') return false;
  return lastPracticed === null || daysBetween(lastPracticed, today) > STALE_DAYS;
}
