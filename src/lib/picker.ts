// The song picker of the plan: which songs it lists for its search, tags and statuses. Pure, unit-tested.
import { displayTitle, EMPTY_FILTER, matchesFilter, type Library, type LibraryKey, type Status } from './library';
import { lastPlayed } from './opened';

export interface PickFilter {
  query: string;
  tags: string[]; // songs need all of them
  exclude: string[]; // songs with any of them are left out
  statuses: Status[]; // any of them; empty = all
  sort: 'title' | 'neglected';
}

export const EMPTY_PICK: PickFilter = { query: '', tags: [], exclude: [], statuses: [], sort: 'title' };

/** One tap on a tag goes on: all → only with it (✓) → without it (✕) → all. */
export function cycleTag(f: PickFilter, tag: string): PickFilter {
  const without = (l: string[]) => l.filter((x) => x !== tag);
  if (f.tags.includes(tag)) return { ...f, tags: without(f.tags), exclude: [...f.exclude, tag] };
  if (f.exclude.includes(tag)) return { ...f, exclude: without(f.exclude) };
  return { ...f, tags: [...f.tags, tag] };
}

/** Songs to pick from (only ones whose file is there); "neglected" puts never played ones first. */
export function pickSongs(lib: Library, existing: Set<LibraryKey>, f: PickFilter): LibraryKey[] {
  const filter = { ...EMPTY_FILTER, query: f.query, tags: f.tags, exclude: f.exclude };
  const days = f.sort === 'neglected' ? lastPlayed(lib) : null;
  const last = (p: LibraryKey) => days?.get(p) ?? '';
  return Object.entries(lib.songs)
    .filter(([p, s]) => existing.has(p) && (!f.statuses.length || f.statuses.includes(s.status)) && matchesFilter(p, s, filter))
    .map(([p]) => ({ p, title: displayTitle(p, lib.songs[p]), last: last(p) }))
    .sort((a, b) => (a.last < b.last ? -1 : a.last > b.last ? 1 : a.title.localeCompare(b.title)))
    .map((x) => x.p);
}

/** The library's tag with this name, so a new routine "metal" starts with the tag Metal. */
export function tagNamed(tags: string[], name: string): string | undefined {
  const n = name.trim().toLowerCase();
  return tags.find((t) => t.toLowerCase() === n);
}
