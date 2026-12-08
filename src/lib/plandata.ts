// The plan's data in library.json (`plan`): types, defaults and the repair of what is read. Kept apart from
// plan.ts, which plans with the library, so library.ts can read a plan without importing that logic.
import { t } from './i18n';
import type { LibraryKey } from './library';

export const MOODS = ['tough', 'ok', 'good'] as const;
export type Mood = (typeof MOODS)[number];
export function moodLabel(m: Mood): string {
  return t().mood[m];
}

export const GOAL_CHOICES = [10, 15, 20, 30, 45, 60, 90, 120] as const;
export const ITEM_MINUTES = [5, 10, 15, 20, 30, 45] as const;
export const DEFAULT_GOAL = 30;
/** Minutes a song needs in a week to count for a "songs with tag" goal. */
export const SONG_GOAL_MINUTES = 5;
/** Planned length of an item without its own time, for filling a plan up to the daily goal. */
export const ESTIMATE_MINUTES = 10;

export interface PlanItem {
  id: string;
  song: LibraryKey;
  sectionId?: string;
  note?: string; // e.g. "Warm-up"
  minutes?: number; // target time: a gentle hint when reached, never a hard stop
  suggested?: boolean; // added by "Suggest" / "Fill up"
}

export interface DayEntry {
  items?: PlanItem[]; // today's list; without it, today follows the routine
  done?: string[]; // ids of checked items
  mood?: Mood;
  note?: string;
  asked?: boolean; // the mood question was answered or skipped
  [unknown: string]: unknown;
}

export type WeekGoalKind = 'songs' | 'sections' | 'manual';

export interface WeekGoal {
  id: string;
  label: string;
  kind: WeekGoalKind;
  count: number;
  tag?: string; // songs / sections: only songs with this tag
  match?: string; // sections: only sections whose name contains this, e.g. "solo"
}

export interface Plan {
  dailyGoal: number; // minutes
  routine: PlanItem[];
  weekGoals: WeekGoal[];
  days: Record<string, DayEntry>;
  ticks: Record<string, Record<string, number>>; // week start → manual goal id → count
  [unknown: string]: unknown;
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function emptyPlan(): Plan {
  return { dailyGoal: DEFAULT_GOAL, routine: [], weekGoals: [], days: {}, ticks: {} };
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const posInt = (v: unknown, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= 1 ? Math.min(max, Math.round(v)) : undefined;

function normalizeItems(raw: unknown): PlanItem[] {
  if (!Array.isArray(raw)) return [];
  const out: PlanItem[] = [];
  for (const r of raw.map(obj)) {
    if (typeof r.song !== 'string' || !r.song) continue;
    const item: PlanItem = { ...r, id: typeof r.id === 'string' && r.id ? r.id : newId(), song: r.song };
    if (typeof r.sectionId !== 'string' || !r.sectionId) delete item.sectionId;
    if (typeof r.note !== 'string' || !r.note.trim()) delete item.note;
    const m = posInt(r.minutes, 240);
    if (m) item.minutes = m;
    else delete item.minutes;
    if (r.suggested !== true) delete item.suggested;
    out.push(item);
  }
  return out;
}

/** Repairs `plan` read from library.json; unknown fields are kept. */
export function normalizePlan(raw: unknown): Plan {
  const p = obj(raw);
  const days: Record<string, DayEntry> = {};
  for (const [day, d] of Object.entries(obj(p.days))) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const e = obj(d);
    const entry: DayEntry = { ...e };
    if (e.items !== undefined) entry.items = normalizeItems(e.items);
    if (e.done !== undefined) entry.done = Array.isArray(e.done) ? e.done.filter((x): x is string => typeof x === 'string') : [];
    if (e.mood !== undefined && !MOODS.includes(e.mood as Mood)) delete entry.mood;
    days[day] = entry;
  }
  const weekGoals: WeekGoal[] = [];
  for (const g of (Array.isArray(p.weekGoals) ? p.weekGoals : []).map(obj)) {
    const kind = (['songs', 'sections', 'manual'] as const).find((k) => k === g.kind);
    if (!kind) continue;
    weekGoals.push({
      ...g,
      id: typeof g.id === 'string' && g.id ? g.id : newId(),
      label: typeof g.label === 'string' ? g.label : '',
      kind,
      count: posInt(g.count, 50) ?? 1,
      ...(typeof g.tag === 'string' && g.tag ? { tag: g.tag } : { tag: undefined }),
      ...(typeof g.match === 'string' && g.match.trim() ? { match: g.match.trim() } : { match: undefined }),
    });
  }
  for (const g of weekGoals) {
    if (g.tag === undefined) delete g.tag;
    if (g.match === undefined) delete g.match;
  }
  const ticks: Record<string, Record<string, number>> = {};
  for (const [week, t] of Object.entries(obj(p.ticks))) {
    const row: Record<string, number> = {};
    for (const [id, n] of Object.entries(obj(t))) if (typeof n === 'number' && n > 0) row[id] = Math.round(n);
    ticks[week] = row;
  }
  return {
    ...p,
    dailyGoal: posInt(p.dailyGoal, 600) ?? DEFAULT_GOAL,
    routine: normalizeItems(p.routine),
    weekGoals,
    days,
    ticks,
  };
}
