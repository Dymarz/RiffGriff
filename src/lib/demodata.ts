// The demo's example data was written for one fixed day (its "anchor"). Moving every date by the days between
// that anchor and today makes the history and the plan look current on every first visit. Pure, unit-tested.

const DATE = /^(\d{4})-(\d{2})-(\d{2})(?=$|T)/;

/** Whole days from day key `from` to day key `to` ('YYYY-MM-DD'); negative if `to` comes first. */
export function daysBetween(from: string, to: string): number {
  return Math.round((utcDay(to) - utcDay(from)) / 86_400_000);
}

function utcDay(key: string): number {
  const m = DATE.exec(key);
  if (!m) throw new Error(`Not a day: ${key}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Moves a day ('YYYY-MM-DD') or local date-time ('YYYY-MM-DDTHH:MM:SS') by `days`; other text stays as it is. */
export function shiftDate(text: string, days: number): string {
  const m = DATE.exec(text);
  if (!m || days === 0) return text;
  const d = new Date(utcDay(text) + days * 86_400_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}${text.slice(m[0].length)}`;
}

/**
 * Moves every date in parsed JSON by `days`: string values and object keys (the plan's days are keyed by day).
 * Works on any field, so new dated fields in library.json need no change here.
 */
export function shiftDates<T>(value: T, days: number): T {
  if (days === 0) return value;
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return shiftDate(v, days);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [shiftDate(k, days), walk(x)]));
    }
    return v;
  };
  return walk(value) as T;
}
