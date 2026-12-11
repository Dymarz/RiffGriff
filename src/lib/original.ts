// The original beside the notation editor: which sheet music in the library fits a tab best, and how the pages of
// several photos/PDFs are counted as one.
import { displayTitle, isSheetFile, type Library, type LibraryKey, type OriginalRef } from './library';

const folderOf = (path: LibraryKey) => path.replace(/\/$/, '').replace(/[^/]*$/, '');

/** Words of a title or file name worth comparing: lower case, without accents, three letters or more. */
export function titleWords(text: string): Set<string> {
  const plain = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '');
  return new Set(plain.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3));
}

/**
 * The library's sheet music (PDFs, photos, photo folders) for a tab, the likeliest original first: same folder,
 * then words shared with the tab's title or file name, then by title.
 */
export function originalCandidates(path: LibraryKey, keys: Iterable<LibraryKey>, lib: Library): LibraryKey[] {
  const own = titleWords(`${displayTitle(path, lib.songs[path])} ${path.split('/').pop() ?? ''}`);
  const folder = folderOf(path);
  const score = (k: LibraryKey) => {
    const words = titleWords(`${displayTitle(k, lib.songs[k])} ${k.replace(/\/$/, '').split('/').pop() ?? ''}`);
    let n = 0;
    for (const w of words) if (own.has(w)) n++;
    return (folderOf(k) === folder ? 10 : 0) + n;
  };
  return [...keys]
    .filter((k) => k !== path && isSheetFile(k))
    .map((k) => ({ k, s: score(k), title: displayTitle(k, lib.songs[k]) }))
    .sort((a, b) => b.s - a.s || a.title.localeCompare(b.title))
    .map((x) => x.k);
}

/** Page `page` (1-based, across all parts) as a part index and that part's page; null outside. */
export function pagePart(counts: readonly number[], page: number): { part: number; page: number } | null {
  let p = page;
  for (let i = 0; i < counts.length; i++) {
    if (p >= 1 && p <= counts[i]) return { part: i, page: p };
    p -= counts[i];
  }
  return null;
}

/** The stored original's parts that still exist in the folder (an older version stored one `path`). */
export function originalPaths(o: OriginalRef | undefined, exists: (k: LibraryKey) => boolean): LibraryKey[] {
  if (!o) return [];
  const old = (o as { path?: unknown }).path;
  const list = Array.isArray(o.paths) ? o.paths : typeof old === 'string' ? [old] : [];
  return list.filter((k) => typeof k === 'string' && exists(k));
}

/** Toggles a part in a picked list: added at the end, or removed (the order of the others stays). */
export function togglePart(list: readonly LibraryKey[], k: LibraryKey): LibraryKey[] {
  return list.includes(k) ? list.filter((x) => x !== k) : [...list, k];
}
