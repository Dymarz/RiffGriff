// Practice planning for the Today view: daily goal, today's plan (a checklist), the routine it
// starts from, suggestions, weekly goals and how each day went. Pure, unit-tested.
// Stored as `plan` in library.json. Days are local 'YYYY-MM-DD', weeks start on Monday.
import { addDays, dayKey, minutesByDay, weekStart } from './history';
import { displayTitle, isSheetFile, songStats, todayList, type Library } from './library';
import { nextSection, type Section } from './sections';

export const MOODS = ['tough', 'ok', 'good'] as const;
export type Mood = (typeof MOODS)[number];
export const MOOD_LABEL: Record<Mood, string> = { tough: 'Tough', ok: 'Okay', good: 'Went great' };

export const GOAL_CHOICES = [10, 15, 20, 30, 45, 60, 90, 120] as const;
export const ITEM_MINUTES = [5, 10, 15, 20, 30, 45] as const;
export const DEFAULT_GOAL = 30;
/** Minutes a song needs in a week to count for a "songs with tag" goal. */
export const SONG_GOAL_MINUTES = 5;
/** Planned length of an item without its own time, for filling a plan up to the daily goal. */
export const ESTIMATE_MINUTES = 10;

export interface PlanItem {
  id: string;
  song: string; // library key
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

export function planOf(lib: Library): Plan {
  return lib.plan ?? emptyPlan();
}

export function withPlan(lib: Library, fn: (p: Plan) => Plan): Library {
  return { ...lib, plan: fn(planOf(lib)) };
}

export function dayOf(plan: Plan, day: string): DayEntry {
  return plan.days[day] ?? {};
}

export function setDay(plan: Plan, day: string, patch: Partial<DayEntry>): Plan {
  return { ...plan, days: { ...plan.days, [day]: { ...dayOf(plan, day), ...patch } } };
}

/** Today's list: the day's own list, or the routine while the day has none. */
export function itemsFor(plan: Plan, day: string): PlanItem[] {
  return dayOf(plan, day).items ?? plan.routine;
}

/** Changes today's list; the first change copies the routine into the day. */
export function editToday(plan: Plan, day: string, fn: (items: PlanItem[]) => PlanItem[]): Plan {
  return setDay(plan, day, { items: fn(itemsFor(plan, day)) });
}

export function toggleDone(plan: Plan, day: string, id: string): Plan {
  const done = dayOf(plan, day).done ?? [];
  return setDay(plan, day, { done: done.includes(id) ? done.filter((x) => x !== id) : [...done, id] });
}

/** The first item not checked off yet. */
export function nextItem(items: PlanItem[], done: string[]): PlanItem | null {
  return items.find((i) => !done.includes(i.id)) ?? null;
}

export function moveItem(items: PlanItem[], id: string, delta: -1 | 1): PlanItem[] {
  const i = items.findIndex((x) => x.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= items.length) return items;
  const out = [...items];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

// ---------------------------------------------------------------- daily goal

export function minutesOn(lib: Library, day: string): number {
  return minutesByDay(lib.sessions).get(day) ?? 0;
}

/** Days of the week containing `today` (up to today) on which the goal was reached. */
export function goalDaysThisWeek(lib: Library, today: string, goal: number): number {
  const byDay = minutesByDay(lib.sessions);
  let n = 0;
  for (let d = weekStart(today); d <= today; d = addDays(d, 1)) if ((byDay.get(d) ?? 0) >= goal) n++;
  return n;
}

/** Monday to Sunday of the current week with each day's mood (if rated). */
export function weekMoods(plan: Plan, today: string): { day: string; mood?: Mood }[] {
  const start = weekStart(today);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    return { day, mood: plan.days[day]?.mood };
  });
}

// ---------------------------------------------------------------- weekly goals

const hasTag = (lib: Library, path: string, tag?: string) =>
  !tag || (lib.songs[path]?.tags ?? []).some((t) => t.toLowerCase() === tag.toLowerCase());

const sectionMatches = (s: Section, match?: string) => !match || s.name.toLowerCase().includes(match.toLowerCase());

/** Songs (with the goal's tag) practiced at least SONG_GOAL_MINUTES this week. */
export function songsThisWeek(lib: Library, today: string, tag?: string): string[] {
  const from = weekStart(today);
  const per = new Map<string, number>();
  for (const s of lib.sessions) {
    const d = dayKey(s.date);
    if (d < from || d > today || !hasTag(lib, s.song, tag)) continue;
    per.set(s.song, (per.get(s.song) ?? 0) + s.minutes);
  }
  return [...per].filter(([, m]) => m >= SONG_GOAL_MINUTES).map(([p]) => p);
}

/** Sections (in songs with the tag, named like `match`) confirmed "✓ Clean" this week. */
export function cleanSectionsThisWeek(lib: Library, today: string, tag?: string, match?: string): { song: string; id: string }[] {
  const from = weekStart(today);
  const out: { song: string; id: string }[] = [];
  for (const [path, song] of Object.entries(lib.songs)) {
    if (!hasTag(lib, path, tag)) continue;
    for (const s of song.sections ?? []) {
      const d = s.cleanAt ? dayKey(s.cleanAt) : '';
      if (d >= from && d <= today && sectionMatches(s, match)) out.push({ song: path, id: s.id });
    }
  }
  return out;
}

export function goalProgress(lib: Library, plan: Plan, goal: WeekGoal, today: string): number {
  if (goal.kind === 'songs') return songsThisWeek(lib, today, goal.tag).length;
  if (goal.kind === 'sections') return cleanSectionsThisWeek(lib, today, goal.tag, goal.match).length;
  return plan.ticks[weekStart(today)]?.[goal.id] ?? 0;
}

/** Ticks a manual goal once more (or back, with -1) for the current week. */
export function tick(plan: Plan, goalId: string, today: string, delta: 1 | -1): Plan {
  const week = weekStart(today);
  const row = { ...(plan.ticks[week] ?? {}) };
  const n = Math.max(0, (row[goalId] ?? 0) + delta);
  if (n) row[goalId] = n;
  else delete row[goalId];
  return { ...plan, ticks: { ...plan.ticks, [week]: row } };
}

/** "counts by itself: …" / "tick it off yourself": how a goal is counted, for the UI. */
export function goalHow(goal: WeekGoal): string {
  if (goal.kind === 'manual') return 'tick it off yourself';
  if (goal.kind === 'songs') return `counts by itself: songs${goal.tag ? ` tagged ${goal.tag}` : ''}, ${SONG_GOAL_MINUTES}+ min this week`;
  const what = goal.match ? `sections named “${goal.match}”` : 'sections';
  return `counts by itself: ${what}${goal.tag ? ` in ${goal.tag} songs` : ''} confirmed ✓ Clean this week`;
}

/** A label from the goal's settings, e.g. "Classical: 2 songs", "1 solo". */
export function defaultGoalLabel(g: Omit<WeekGoal, 'id' | 'label'>): string {
  const noun = (one: string, many: string) => (g.count === 1 ? one : many);
  if (g.kind === 'songs') return `${g.tag ? `${g.tag}: ` : ''}${g.count} ${noun('song', 'songs')}`;
  if (g.kind === 'sections') {
    const name = g.match ? g.match.toLowerCase() : 'section';
    return `${g.tag ? `${g.tag}: ` : ''}${g.count} ${g.count === 1 ? name : `${name}s`}`;
  }
  return `${g.count}× practice goal`;
}

// ---------------------------------------------------------------- suggestions

/**
 * Suggests items for today: songs being learned or refreshed (least recently practiced first),
 * each at its next open section. Songs that move an unmet weekly goal come first. Adds items
 * until the planned time covers what is left of the daily goal (3 to 5 items); songs already
 * on the list are skipped.
 */
export function suggestItems(lib: Library, plan: Plan, today: string, existing: Set<string>, already: PlanItem[]): PlanItem[] {
  const onList = new Set(already.map((i) => i.song));
  const open = plan.weekGoals.filter((g) => g.kind !== 'manual' && goalProgress(lib, plan, g, today) < g.count);
  const practiced = new Set(songsThisWeek(lib, today));
  const helps = (path: string) =>
    open.some((g) => {
      if (!hasTag(lib, path, g.tag)) return false;
      if (g.kind === 'songs') return !practiced.has(path);
      return (lib.songs[path].sections ?? []).some((s) => sectionMatches(s, g.match) && s.status !== 'mastered');
    });
  const candidates = todayList(lib, existing).filter((p) => !onList.has(p));
  const ranked = [...candidates.filter(helps), ...candidates.filter((p) => !helps(p))];

  const planned = already.reduce((m, i) => m + (i.minutes ?? ESTIMATE_MINUTES), 0);
  const left = Math.max(0, plan.dailyGoal - minutesOn(lib, today) - planned);
  const want = Math.min(5, Math.max(already.length ? 1 : 3, Math.ceil(left / ESTIMATE_MINUTES)));
  return ranked.slice(0, want).map((song) => {
    const next = nextSection(lib.songs[song].sections ?? []);
    return { id: newId(), song, ...(next ? { sectionId: next.id } : {}), suggested: true };
  });
}

/** Text under an item: section and tempo, the page of sheet music, or why it was suggested. */
export function itemDetail(lib: Library, item: PlanItem, today: string): string {
  const song = lib.songs[item.song];
  if (!song) return 'File not found';
  const parts: string[] = [];
  if (item.note) parts.push(item.note);
  const sec = item.sectionId ? song.sections?.find((s) => s.id === item.sectionId) : undefined;
  if (sec) {
    const bars = sec.fromBar === sec.toBar ? `bar ${sec.fromBar + 1}` : `bars ${sec.fromBar + 1}–${sec.toBar + 1}`;
    const tempo = sec.cleanTempo ? `clean ${sec.cleanTempo}%` : sec.lastTempo ? `played ${sec.lastTempo}%` : '';
    parts.push(`Section ${sec.name || bars} · ${bars}${tempo ? ` · ${tempo}` : ''}${sec.targetTempo ? ` → ${sec.targetTempo}%` : ''}`);
  } else if (isSheetFile(item.song)) {
    parts.push(song.lastPage && song.lastPage > 1 ? `Sheet music · page ${song.lastPage}` : 'Sheet music · from the start');
  } else if (!item.note) {
    parts.push('From where you left off');
  }
  if (song.status === 'refresh') {
    const last = songStats(lib).get(item.song)?.lastPracticed;
    const days = last ? Math.round((Date.parse(today) - Date.parse(dayKey(last))) / 86_400_000) : null;
    parts.push(days === null ? 'Needs refresh' : `Needs refresh · not practiced for ${days} days`);
  }
  return parts.join(' · ');
}

export function itemTitle(lib: Library, item: PlanItem): string {
  return displayTitle(item.song, lib.songs[item.song]);
}
