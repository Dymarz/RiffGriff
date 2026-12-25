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
  source?: 'suggest'; // `items` came from suggestions, not from a routine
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

/** A named list to start a day from, like a playlist. An empty name shows as "My routine" (the one from before names). */
export interface Routine {
  name: string;
  items: PlanItem[];
  gig?: Gig; // set while the routine is prepared for a gig
  [unknown: string]: unknown;
}

/** How a song went when judged: fine, some spots, unsure as a whole, or still to be learned. */
export const GIG_STATES = ['ok', 'spots', 'unsure', 'big'] as const;
export type GigState = (typeof GIG_STATES)[number];

/** Something to get clean before the first run: a section, a spot in own words, or the whole piece at a pace. */
export interface GigTodo {
  section?: string;
  text?: string; // own words, or the section's name in case it is deleted
  step?: 'slow' | 'faster';
  done?: string; // day it was ticked
}

export interface GigSong {
  state: GigState;
  todo: GigTodo[];
  runs: string[]; // days it was confirmed as played through without a stop; two make it finished
  last: string; // day it was last judged or played through
  reserve?: boolean; // left out of the set
  polish?: string[];
  [unknown: string]: unknown;
}

/** Preparation for a gig (logic in gig.ts). Songs by library key, so two devices' progress merges per song. */
export interface Gig {
  date: string;
  songs: Record<LibraryKey, GigSong>;
  focus?: LibraryKey;
  warm?: { day: string; song: LibraryKey; kind: 'second' | 'keep' }; // the day's song to keep warm, once played
  [unknown: string]: unknown;
}

export interface Plan {
  dailyGoal: number; // minutes
  /** By id, in the order shown. Not a list, so that merging keeps changes to different routines on two devices. */
  routines: Record<string, Routine>;
  current?: string; // the routine chosen last; days without their own list follow it
  weekGoals: WeekGoal[];
  days: Record<string, DayEntry>;
  ticks: Record<string, Record<string, number>>; // week start → manual goal id → count
  [unknown: string]: unknown;
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Starts with a letter: number-like keys would jump to the front of `routines`. */
export function newRoutineId(): string {
  return `r${newId()}`;
}

/** The id of the single routine from before there were several. Fixed, so two devices migrate alike. */
const FIRST_ROUTINE = 'main';

export function emptyPlan(): Plan {
  return { dailyGoal: DEFAULT_GOAL, routines: {}, weekGoals: [], days: {}, ticks: {} };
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

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v);

function normalizeGig(raw: unknown): Gig | undefined {
  const g = obj(raw);
  if (!isDay(g.date)) return undefined;
  const songs: Gig['songs'] = {};
  for (const [path, v] of Object.entries(obj(g.songs))) {
    const s = obj(v);
    const state = GIG_STATES.find((x) => x === s.state);
    if (!state) continue; // asked again
    const todo = (Array.isArray(s.todo) ? s.todo : []).map(obj).filter((x) => x.section || x.text || x.step) as GigTodo[];
    songs[path] = { ...s, state, todo, runs: Array.isArray(s.runs) ? s.runs.filter(isDay) : [], last: isDay(s.last) ? s.last : '' };
  }
  const { focus, warm, ...rest } = g;
  const w = obj(warm);
  return {
    ...rest,
    date: g.date,
    songs,
    ...(typeof focus === 'string' ? { focus } : {}),
    ...(isDay(w.day) && typeof w.song === 'string' ? { warm: { day: w.day, song: w.song, kind: w.kind === 'second' ? 'second' : 'keep' } } : {}),
  };
}

function normalizeRoutines(p: Record<string, unknown>): Record<string, Routine> {
  if (p.routines === undefined) {
    const items = normalizeItems(p.routine);
    return items.length ? { [FIRST_ROUTINE]: { name: '', items } } : {};
  }
  const out: Record<string, Routine> = {};
  for (const [id, raw] of Object.entries(obj(p.routines))) {
    const { gig: rawGig, ...r } = obj(raw);
    const gig = normalizeGig(rawGig);
    out[id] = { ...r, name: typeof r.name === 'string' ? r.name : '', items: normalizeItems(r.items), ...(gig ? { gig } : {}) };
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
    if (e.source !== 'suggest') delete entry.source;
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
  const routines = normalizeRoutines(p);
  const { routine: _old, current, ...rest } = p;
  const chosen = typeof current === 'string' && routines[current] ? current : Object.keys(routines)[0];
  return {
    ...rest,
    dailyGoal: posInt(p.dailyGoal, 600) ?? DEFAULT_GOAL,
    routines,
    ...(chosen ? { current: chosen } : {}),
    weekGoals,
    days,
    ticks,
  };
}
