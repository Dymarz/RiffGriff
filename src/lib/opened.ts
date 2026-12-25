// Which days a song was open, noted without a timer: many people open a tab and just play. It is no practice
// time and never shown as such; it only keeps the app from claiming that a song lay untouched. Pure, unit-tested.
import { addDays, dayKey } from './history';
import { displayTitle, updateSong, type Library, type LibraryKey } from './library';

/** A song counts as open on a day after this long in a visible window (a quick look doesn't). */
export const OPEN_SECONDS = 120;
/** Days kept per song. */
const KEEP_DAYS = 90;

export function markOpened(lib: Library, path: LibraryKey, day: string): Library {
  const song = lib.songs[path];
  if (!song || song.opened?.[day]) return lib;
  const oldest = addDays(day, -KEEP_DAYS);
  const kept = Object.entries(song.opened ?? {}).filter(([d]) => d >= oldest);
  const next = updateSong(lib, path, { opened: { ...Object.fromEntries(kept), [day]: 1 } });
  return lib.openedSince ? next : { ...next, openedSince: day };
}

/** The days a song was practiced or open, per song. */
export function playedDays(lib: Library): Map<LibraryKey, Set<string>> {
  const out = new Map<LibraryKey, Set<string>>();
  const add = (path: LibraryKey, day: string) => {
    const set = out.get(path) ?? new Set();
    out.set(path, set.add(day));
  };
  for (const s of lib.sessions) add(s.song, dayKey(s.date));
  for (const [path, song] of Object.entries(lib.songs)) for (const day of Object.keys(song.opened ?? {})) add(path, day);
  return out;
}

/** The last day each song was practiced or open. */
export function lastPlayed(lib: Library): Map<LibraryKey, string> {
  return new Map([...playedDays(lib)].map(([path, days]) => [path, [...days].reduce((a, b) => (a > b ? a : b))]));
}

/** Songs to suggest for practice: "learning" and "refresh", longest not played first. */
export function practiceCandidates(lib: Library, existing?: Set<LibraryKey>): LibraryKey[] {
  const last = lastPlayed(lib);
  return Object.entries(lib.songs)
    .filter(([p, s]) => (s.status === 'learning' || s.status === 'refresh') && (!existing || existing.has(p)))
    .map(([path]) => ({ path, day: last.get(path) ?? '', title: displayTitle(path, lib.songs[path]) })) // never played ('') comes first
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.title.localeCompare(b.title)))
    .map((x) => x.path);
}
