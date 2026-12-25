// Preparing a gig: a routine with a date. Each song is judged once, then one song at a time is in focus until it
// went through without a stop on two different days; finished songs are kept warm, and the last days are for
// the whole set, if the user wants that. Pure, unit-tested. Data format (`Routine.gig`) in plandata.ts. Only what the user confirms counts.
import { daysBetween } from './history';
import type { Library, LibraryKey } from './library';
import { playedDays } from './opened';
import { patchRoutine } from './plan';
import type { Gig, GigSong, GigState, GigTodo, Plan, Routine } from './plandata';
import { sectionLabel, type Section } from './sections';
import { t } from './i18n';

/** Days before the gig for playing the whole set only, unless the user chose otherwise. */
export const REHEARSE_DAYS = 2;
/** What can be chosen; 0 = no dress rehearsal. */
export const REHEARSE_CHOICES = [0, 1, 2, 3, 7] as const;

export const rehearseDays = (g: Gig): number => g.rehearse ?? REHEARSE_DAYS;
/** Practice days a week assumed while there is too little history to tell. */
export const DEFAULT_WEEK_DAYS = 5;

export function newGig(date: string, rehearse = REHEARSE_DAYS): Gig {
  return { date, rehearse, songs: {} };
}

/** The set: the routine's songs in order, each once, only those whose file is there. */
export function gigSongs(r: Routine, existing: Set<LibraryKey>): LibraryKey[] {
  return [...new Set(r.items.map((i) => i.song))].filter((p) => existing.has(p));
}

export function patchGig(plan: Plan, id: string, fn: (g: Gig) => Gig): Plan {
  const gig = plan.routines[id]?.gig;
  return gig ? patchRoutine(plan, id, { gig: fn(gig) }) : plan;
}

export function patchGigSong(g: Gig, path: LibraryKey, patch: Partial<GigSong>): Gig {
  const cur = g.songs[path];
  return cur ? { ...g, songs: { ...g.songs, [path]: { ...cur, ...patch } } } : g;
}

// ---------------------------------------------------------------- where a song stands

export function isDone(s: GigSong | undefined): boolean {
  return !!s && (s.state === 'ok' || s.runs.length >= 2);
}

/** Judged, in the set, and not yet played through once. */
export function isOpen(s: GigSong | undefined): boolean {
  return !!s && !s.reserve && !isDone(s) && s.runs.length === 0;
}

export type GigPhase = 'judge' | 'daily' | 'final' | 'today' | 'over';

/** Every song is judged first, however close the gig is. */
export function gigPhase(g: Gig, songs: LibraryKey[], today: string): GigPhase {
  const left = daysBetween(today, g.date);
  if (left < 0) return 'over';
  if (left === 0) return 'today';
  if (songs.some((p) => !g.songs[p])) return 'judge';
  return left <= rehearseDays(g) ? 'final' : 'daily';
}

/** What to work on for a judgement: the chosen spots, every section, or the whole piece slowly, then faster. */
export function todosFor(state: GigState, sections: Section[], spots: GigTodo[] = []): GigTodo[] {
  if (state === 'ok') return [];
  if (state === 'spots') return spots;
  if (state === 'big' && sections.length) return sections.map((s) => ({ section: s.id, text: sectionLabel(s) }));
  return [{ step: 'slow' }, { step: 'faster' }];
}

export function todoLabel(todo: GigTodo, sections: Section[]): string {
  if (todo.step) return t().gig.step[todo.step];
  const section = todo.section ? sections.find((s) => s.id === todo.section) : undefined;
  return section ? sectionLabel(section) : (todo.text ?? t().today.section);
}

/** Judges a song (again): earlier runs no longer count. */
export function judge(g: Gig, path: LibraryKey, state: GigState, todo: GigTodo[], today: string): Gig {
  const { reserve } = g.songs[path] ?? {};
  return { ...g, songs: { ...g.songs, [path]: { state, todo, runs: [], last: today, ...(reserve ? { reserve } : {}) } } };
}

export function unjudge(g: Gig, path: LibraryKey): Gig {
  const { [path]: _gone, ...songs } = g.songs;
  return { ...g, songs };
}

export function toggleTodo(g: Gig, path: LibraryKey, index: number, today: string): Gig {
  const s = g.songs[path];
  if (!s) return g;
  const todo = s.todo.map((x, i) => {
    if (i !== index) return x;
    const { done, ...rest } = x;
    return done ? rest : { ...rest, done: today };
  });
  return patchGigSong(g, path, { todo });
}

/** Other spots for a song; ticks on spots that stay are kept. */
export function changeSpots(g: Gig, path: LibraryKey, spots: GigTodo[]): Gig {
  const old = g.songs[path]?.todo ?? [];
  const same = (a: GigTodo, b: GigTodo) => (a.section || b.section ? a.section === b.section : a.text === b.text);
  return patchGigSong(g, path, { state: 'spots', todo: spots.map((s) => old.find((o) => !o.step && same(o, s)) ?? s) });
}

/** Played through without a stop. The same day counts once, so two runs always mean two days. */
export function confirmRun(g: Gig, path: LibraryKey, today: string): Gig {
  const s = g.songs[path];
  if (!s) return g;
  const runs = isDone(s) || s.runs.includes(today) ? s.runs : [...s.runs, today];
  return patchGigSong(g, path, { runs, last: today });
}

// ---------------------------------------------------------------- today

const RANK: Record<GigState, number> = { big: 0, unsure: 1, spots: 2, ok: 3 };

/** The song to take on next: the most work first, while there is time; then in the order of the set. */
export function nextFocus(g: Gig, songs: LibraryKey[], except?: LibraryKey): LibraryKey | null {
  const open = songs.filter((p) => p !== except && isOpen(g.songs[p]));
  return open.sort((a, b) => RANK[g.songs[a].state] - RANK[g.songs[b].state])[0] ?? null;
}

/** The chosen focus (also while polishing it after its first run), else the next open song. */
export function focusOf(g: Gig, songs: LibraryKey[]): LibraryKey | null {
  const f = g.focus;
  if (f && songs.includes(f) && g.songs[f] && !g.songs[f].reserve) return f;
  return nextFocus(g, songs);
}

export interface Warm {
  song: LibraryKey;
  /** 'second': its second run makes it finished; 'keep': finished, just not to forget it. */
  kind: 'second' | 'keep';
  done: boolean;
}

/** One song a day to play through: a second run that is due, else the finished song left longest. */
export function warmOf(g: Gig, songs: LibraryKey[], today: string): Warm | null {
  if (g.warm?.day === today && songs.includes(g.warm.song)) return { song: g.warm.song, kind: g.warm.kind, done: true };
  const focus = focusOf(g, songs);
  const inSet = songs.filter((p) => g.songs[p] && !g.songs[p].reserve);
  const oldest = (l: LibraryKey[]) => l.sort((a, b) => (g.songs[a].last < g.songs[b].last ? -1 : g.songs[a].last > g.songs[b].last ? 1 : 0))[0];
  const second = oldest(inSet.filter((p) => !isDone(g.songs[p]) && g.songs[p].runs.length === 1 && g.songs[p].runs[0] < today));
  if (second) return { song: second, kind: 'second', done: false };
  const keep = oldest(inSet.filter((p) => p !== focus && isDone(g.songs[p]) && g.songs[p].last < today));
  return keep ? { song: keep, kind: 'keep', done: false } : null;
}

export function confirmWarm(g: Gig, w: Warm, today: string): Gig {
  return { ...confirmRun(g, w.song, today), warm: { day: today, song: w.song, kind: w.kind } };
}

// ---------------------------------------------------------------- is there enough time

/**
 * Days a week with a song practiced or open, over the last four weeks. Counts from the day opened songs are noted
 * (sessions alone miss everything played without the timer); the default until that is two weeks ago.
 */
export function weekDays(lib: Library, today: string): number {
  const ago = [...playedDays(lib).values()].flatMap((days) => [...days].map((d) => daysBetween(d, today))).filter((n) => n >= 0);
  const span = lib.openedSince ? Math.min(28, daysBetween(lib.openedSince, today) + 1) : 0;
  if (span < 14) return DEFAULT_WEEK_DAYS;
  const days = new Set(ago.filter((n) => n < span)).size;
  return Math.max(1, Math.round((days / span) * 7));
}

/** Rough practice days a song still needs: one per open spot (a new section more), one for the first run. */
export function daysNeeded(s: GigSong): number {
  if (!isOpen(s)) return 0;
  return s.todo.filter((x) => !x.done).length * (s.state === 'big' ? 1.5 : 1) + 1;
}

export interface Outlook {
  need: number;
  have: number;
  perWeek: number;
  /** Songs whose leaving out makes it fit, the most work first; never the focus. */
  reserve: LibraryKey[];
}

export function outlook(lib: Library, g: Gig, songs: LibraryKey[], today: string): Outlook {
  const perWeek = weekDays(lib, today);
  const have = Math.max(0, Math.round(((daysBetween(today, g.date) - rehearseDays(g)) * perWeek) / 7));
  const open = songs.filter((p) => isOpen(g.songs[p]));
  let need = open.reduce((n, p) => n + daysNeeded(g.songs[p]), 0);
  const total = Math.ceil(need);
  const reserve: LibraryKey[] = [];
  const focus = focusOf(g, songs);
  for (const p of open.filter((x) => x !== focus).sort((a, b) => daysNeeded(g.songs[b]) - daysNeeded(g.songs[a]))) {
    if (Math.ceil(need) <= have) break;
    need -= daysNeeded(g.songs[p]);
    reserve.push(p);
  }
  return { need: total, have, perWeek, reserve };
}
