// Practice planning for the Today view: daily goal, today's plan (a checklist), the routines it
// can start from, suggestions, weekly goals and how each day went. Pure, unit-tested.
// Stored as `plan` in library.json (data model in plandata.ts). Days are local 'YYYY-MM-DD', weeks start on Monday.
import { addDays, dayKey, minutesByDay, weekStart } from './history';
import { displayTitle, isSheetFile, practiceCandidates, songStats, type Library, type LibraryKey } from './library';
import { nextSection, type Section } from './sections';
import { t } from './i18n';
import {
  emptyPlan,
  ESTIMATE_MINUTES,
  newId,
  SONG_GOAL_MINUTES,
  type DayEntry,
  type Mood,
  type Plan,
  type PlanItem,
  type Routine,
  type WeekGoal,
} from './plandata';

// Views and tests import the whole plan API from here.
export * from './plandata';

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

const NONE: PlanItem[] = [];

/** The id of the routine a day follows; null without routines or while the day shows suggestions. */
export function activeRoutine(plan: Plan, day: string): string | null {
  if (dayOf(plan, day).source === 'suggest') return null;
  if (plan.current && plan.routines[plan.current]) return plan.current;
  return Object.keys(plan.routines)[0] ?? null;
}

/** Today's list: the day's own list, or the chosen routine while the day has none. */
export function itemsFor(plan: Plan, day: string): PlanItem[] {
  const id = activeRoutine(plan, day);
  return dayOf(plan, day).items ?? (id ? plan.routines[id].items : NONE);
}

// ---------------------------------------------------------------- routines

export function routineName(r: Routine): string {
  return r.name || t().today.myRoutine;
}

/** Planned minutes of a list; items without a time count with the usual estimate. */
export function plannedMinutes(items: PlanItem[]): number {
  return items.reduce((m, i) => m + (i.minutes ?? ESTIMATE_MINUTES), 0);
}

/** Drops the day's own list, so it follows the chosen routine again. Checks and mood stay. */
export function followRoutine(plan: Plan, day: string): Plan {
  if (!plan.days[day]) return plan;
  const { items: _items, source: _source, ...rest } = plan.days[day];
  return { ...plan, days: { ...plan.days, [day]: rest } };
}

export function chooseRoutine(plan: Plan, day: string, id: string): Plan {
  return plan.routines[id] ? { ...followRoutine(plan, day), current: id } : plan;
}

/** Adds a routine at the end and chooses it for the day. */
export function addRoutine(plan: Plan, day: string, id: string, name: string, items: PlanItem[] = []): Plan {
  const clean = items.map(({ suggested: _s, ...rest }) => rest);
  return chooseRoutine({ ...plan, routines: { ...plan.routines, [id]: { name, items: clean } } }, day, id);
}

export function patchRoutine(plan: Plan, id: string, patch: Partial<Routine>): Plan {
  const r = plan.routines[id];
  return r ? { ...plan, routines: { ...plan.routines, [id]: { ...r, ...patch } } } : plan;
}

/** Leaves the gig mode; the songs stay. */
export function endGig(plan: Plan, id: string): Plan {
  const r = plan.routines[id];
  if (!r) return plan;
  const { gig: _gig, ...rest } = r;
  return { ...plan, routines: { ...plan.routines, [id]: rest as Routine } };
}

/** Copies a routine right behind itself (with new item ids, so checks aren't shared) and chooses the copy. */
export function duplicateRoutine(plan: Plan, day: string, id: string, copyId: string, name: string): Plan {
  const r = plan.routines[id];
  if (!r) return plan;
  const { gig: _gig, ...list } = r; // the copy isn't prepared for the same gig
  const copy: Routine = { ...list, name, items: r.items.map((i) => ({ ...i, id: newId() })) };
  const routines = Object.fromEntries(Object.entries(plan.routines).flatMap((e) => (e[0] === id ? [e, [copyId, copy]] : [e])));
  return chooseRoutine({ ...plan, routines }, day, copyId);
}

/** Removes a routine; the day goes on with its neighbour. */
export function removeRoutine(plan: Plan, day: string, id: string): Plan {
  const ids = Object.keys(plan.routines);
  const at = ids.indexOf(id);
  if (at < 0) return plan;
  const { [id]: _gone, ...routines } = plan.routines;
  const { current: _c, ...rest } = followRoutine(plan, day);
  const next = ids[at + 1] ?? ids[at - 1];
  return { ...rest, routines, ...(next ? { current: next } : {}) } as Plan;
}

export function moveRoutine(plan: Plan, id: string, delta: -1 | 1): Plan {
  const list = Object.entries(plan.routines);
  const i = list.findIndex(([k]) => k === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return plan;
  [list[i], list[j]] = [list[j], list[i]];
  return { ...plan, routines: Object.fromEntries(list) };
}

/** Adds another routine's items to the end of today's list (items already there are skipped). */
export function appendRoutine(plan: Plan, day: string, id: string): Plan {
  const more = plan.routines[id]?.items ?? NONE;
  return editToday(plan, day, (l) => [...l, ...more.filter((i) => !l.some((x) => x.id === i.id))]);
}

/** Makes today's own list the routine's list from now on. */
export function keepToday(plan: Plan, day: string): Plan {
  const id = activeRoutine(plan, day);
  const items = dayOf(plan, day).items;
  if (!id || !items) return plan;
  return followRoutine(patchRoutine(plan, id, { items: items.map(({ suggested: _s, ...rest }) => rest) }), day);
}

// ---------------------------------------------------------------- items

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

/** The items in the order of `ids`; items not named there (added meanwhile) stay at the end. */
export function orderItems(items: PlanItem[], ids: string[]): PlanItem[] {
  const named = ids.map((id) => items.find((i) => i.id === id)).filter((i): i is PlanItem => !!i);
  return [...named, ...items.filter((i) => !ids.includes(i.id))];
}

export function newItems(songs: LibraryKey[]): PlanItem[] {
  return songs.map((song) => ({ id: newId(), song }));
}

/** Copies an item right behind itself for another section of the same song. */
export function repeatItem(items: PlanItem[], id: string, sectionId: string | undefined): PlanItem[] {
  return items.flatMap((i) => {
    if (i.id !== id) return [i];
    const { sectionId: _s, ...rest } = i;
    return [i, { ...rest, id: newId(), ...(sectionId ? { sectionId } : {}) }];
  });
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
  const m = t().plan;
  if (goal.kind === 'manual') return m.howManual;
  if (goal.kind === 'songs') return m.howSongs(goal.tag, SONG_GOAL_MINUTES);
  return m.howSections(goal.match, goal.tag);
}

/** A label from the goal's settings, e.g. "Classical: 2 songs", "1 solo". */
export function defaultGoalLabel(g: Omit<WeekGoal, 'id' | 'label'>): string {
  const m = t().plan;
  const tag = g.tag ? `${g.tag}: ` : '';
  if (g.kind === 'songs') return tag + m.labelSongs(g.count);
  if (g.kind === 'sections') return tag + m.labelSections(g.count, g.match);
  return m.labelManual(g.count);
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
  const candidates = practiceCandidates(lib, existing).filter((p) => !onList.has(p));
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
  const m = t().plan;
  if (!song) return m.fileNotFound;
  const parts: string[] = [];
  if (item.note) parts.push(item.note);
  const sec = item.sectionId ? song.sections?.find((s) => s.id === item.sectionId) : undefined;
  if (sec) {
    const bars = sec.fromBar === sec.toBar ? m.bar(sec.fromBar + 1) : m.bars(sec.fromBar + 1, sec.toBar + 1);
    const tempo = sec.cleanTempo ? m.clean(sec.cleanTempo) : sec.lastTempo ? m.played(sec.lastTempo) : '';
    parts.push(`${m.section(sec.name || bars)} · ${bars}${tempo ? ` · ${tempo}` : ''}`);
  } else if (isSheetFile(item.song)) {
    parts.push(song.lastPage && song.lastPage > 1 ? m.sheetPage(song.lastPage) : m.sheetStart);
  } else if (!item.note) {
    parts.push(m.leftOff);
  }
  if (song.status === 'refresh') {
    const last = songStats(lib).get(item.song)?.lastPracticed;
    const days = last ? Math.round((Date.parse(today) - Date.parse(dayKey(last))) / 86_400_000) : null;
    parts.push(days === null ? m.needsRefresh : m.notPracticedFor(days));
  }
  return parts.join(' · ');
}

export function itemTitle(lib: Library, item: PlanItem): string {
  return displayTitle(item.song, lib.songs[item.song]);
}
