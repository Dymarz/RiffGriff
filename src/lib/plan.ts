// Practice planning for the Today view: daily goal, today's plan (a checklist), the routine it
// starts from, suggestions, weekly goals and how each day went. Pure, unit-tested.
// Stored as `plan` in library.json (data model in plandata.ts). Days are local 'YYYY-MM-DD', weeks start on Monday.
import { addDays, dayKey, minutesByDay, weekStart } from './history';
import { displayTitle, isSheetFile, practiceCandidates, songStats, type Library } from './library';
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
    parts.push(`${m.section(sec.name || bars)} · ${bars}${tempo ? ` · ${tempo}` : ''}${sec.targetTempo ? ` → ${sec.targetTempo}%` : ''}`);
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
