// Practice planning for the Plan view: today's plan (a checklist), the routines it can start from and suggestions.
// Pure, unit-tested. Stored as `plan` in library.json (data model in plandata.ts). Days are local 'YYYY-MM-DD'.
import { daysBetween } from './history';
import { displayTitle, isSheetFile, type Library, type LibraryKey } from './library';
import { lastPlayed, practiceCandidates } from './opened';
import { nextSection } from './sections';
import { t } from './i18n';
import {
  emptyPlan,
  ESTIMATE_MINUTES,
  newId,
  type DayEntry,
  type Plan,
  type PlanItem,
  type Routine,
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

// ---------------------------------------------------------------- suggestions

/** Songs on a list of suggestions. */
const SUGGESTIONS = 4;

/**
 * Suggests items for today: songs being learned or refreshed (least recently played first), each at its next open
 * section, up to four on the list (at least one more). Songs already on the list are skipped.
 */
export function suggestItems(lib: Library, existing: Set<string>, already: PlanItem[]): PlanItem[] {
  const onList = new Set(already.map((i) => i.song));
  const candidates = practiceCandidates(lib, existing).filter((p) => !onList.has(p));
  return candidates.slice(0, Math.max(1, SUGGESTIONS - already.length)).map((song) => {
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
    const last = lastPlayed(lib).get(item.song);
    parts.push(last ? m.notPracticedFor(daysBetween(last, today)) : m.needsRefresh);
  }
  return parts.join(' · ');
}

export function itemTitle(lib: Library, item: PlanItem): string {
  return displayTitle(item.song, lib.songs[item.song]);
}
