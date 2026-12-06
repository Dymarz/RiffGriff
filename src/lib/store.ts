// Global app state (Preact signals) and the debounced library.json writer.
import { computed, signal } from '@preact/signals';
import * as fsx from './fs';
import {
  emptyLibrary,
  isSheetFile,
  libraryItems,
  parseLibrary,
  serializeLibrary,
  syncWithFiles,
  type Library,
} from './library';

export const dir = signal<FileSystemDirectoryHandle | null>(null);
/** Library key → file. For a photo folder (key ends in "/") this is its first page. */
export const files = signal<Map<string, FileSystemFileHandle>>(new Map());
/** Photo folder key → its pages in order. */
export const pageFiles = signal<Map<string, FileSystemFileHandle[]>>(new Map());
export const library = signal<Library>(emptyLibrary());
export const saveState = signal<'saved' | 'pending' | 'saving' | 'error'>('saved');
export const toast = signal<{ text: string; kind: 'info' | 'warn' | 'error' } | null>(null);

export const existingPaths = computed(() => new Set(files.value.keys()));
export const orphans = computed(() =>
  Object.keys(library.value.songs)
    .filter((p) => !files.value.has(p))
    .sort(),
);

// ---------------------------------------------------------------- routing

export type Route =
  | { name: 'today' }
  | { name: 'library' }
  | { name: 'history' }
  | { name: 'song'; path: string; section?: string; plan?: string }
  | { name: 'info'; page: InfoPage };

/** About pages: on the start screen, and reachable as #/why etc. with a folder open too. */
export const INFO_PAGES = ['why', 'guide', 'imprint', 'privacy'] as const;
export type InfoPage = (typeof INFO_PAGES)[number];

function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  if (h.startsWith('song/')) {
    // The path is URI-encoded, so a literal '?' only ever starts the query.
    const [encPath, query = ''] = h.slice(5).split('?');
    const q = new URLSearchParams(query);
    return { name: 'song', path: decodeURIComponent(encPath), section: q.get('section') ?? undefined, plan: q.get('plan') ?? undefined };
  }
  if (h === 'library') return { name: 'library' };
  if (h === 'history') return { name: 'history' };
  if ((INFO_PAGES as readonly string[]).includes(h)) return { name: 'info', page: h as InfoPage };
  return { name: 'today' };
}

export const route = signal<Route>(parseHash(location.hash));
window.addEventListener('hashchange', () => (route.value = parseHash(location.hash)));

/** Link to a song, optionally at a section and as an item of today's plan (for its time hint). */
export function songHref(path: string, sectionId?: string, planItem?: string): string {
  const q = new URLSearchParams();
  if (sectionId) q.set('section', sectionId);
  if (planItem) q.set('plan', planItem);
  const query = q.toString();
  return `#/song/${encodeURIComponent(path)}${query ? `?${query}` : ''}`;
}

// ---------------------------------------------------------------- toast

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(text: string, kind: 'info' | 'warn' | 'error' = 'info', ms = 5000) {
  toast.value = { text, kind };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = null), ms);
}

// ---------------------------------------------------------------- persistence

const SAVE_DELAY_MS = 600;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let writeChain: Promise<void> = Promise.resolve();

/** Applies a change to the library and schedules a write of library.json. */
export function mutate(fn: (lib: Library) => Library) {
  const next = fn(library.value);
  if (next === library.value) return;
  library.value = next;
  saveState.value = 'pending';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flush(), SAVE_DELAY_MS);
}

/** Writes pending changes now. Writes are serialized so they never interleave. */
export function flush(): Promise<void> {
  clearTimeout(saveTimer);
  const d = dir.value;
  if (!d || saveState.value !== 'pending') return writeChain;
  saveState.value = 'saving';
  const snapshot = library.value;
  writeChain = writeChain
    .then(() => fsx.writeLibraryText(d, serializeLibrary(snapshot)))
    .then(() => {
      // Only mark saved if nothing changed meanwhile.
      if (library.value === snapshot) saveState.value = 'saved';
      else saveState.value = 'pending';
    })
    .catch((e) => {
      console.error(e);
      saveState.value = 'error';
      showToast(`Saving failed: ${(e as Error).message}`, 'error', 10000);
    });
  return writeChain;
}

window.addEventListener('pagehide', () => void flush());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flush();
});

// ---------------------------------------------------------------- open folder

/** Loads a folder that already has read/write permission. */
export async function openDirectory(d: FileSystemDirectoryHandle): Promise<void> {
  const [text, scanned] = await Promise.all([fsx.readLibraryText(d), fsx.scanTabs(d)]);
  let lib: Library;
  try {
    lib = parseLibrary(text);
  } catch (e) {
    throw new Error(
      `${fsx.LIBRARY_FILE} is damaged and was left untouched (${(e as Error).message}). ` +
        'Please repair or rename it.',
    );
  }
  const items = applyScan(scanned);
  const { library: synced, added } = syncWithFiles(lib, items);
  dir.value = d;
  library.value = synced;
  saveState.value = 'saved';
  await fsx.rememberDirectory(d);
  if (added.length > 0 || text === null) {
    saveState.value = 'pending';
    await flush();
  }
  if (added.length > 0 && text !== null) {
    showToast(foundMessage(added.length));
  }
  void fillMissingMetadata();
}

/** Sets `files` and `pageFiles` from a folder scan and returns the library keys. */
function applyScan(scanned: Map<string, FileSystemFileHandle>): string[] {
  const { items, pages } = libraryItems([...scanned.keys()]);
  files.value = new Map(items.map((k) => [k, scanned.get(pages.get(k)?.[0] ?? k)!]));
  pageFiles.value = new Map([...pages].map(([k, ps]) => [k, ps.map((p) => scanned.get(p)!)]));
  return items;
}

function foundMessage(n: number): string {
  return `Found ${n} new file${n === 1 ? '' : 's'}`;
}

export async function rescan(): Promise<void> {
  const d = dir.value;
  if (!d) return;
  const items = applyScan(await fsx.scanTabs(d));
  const { library: synced, added } = syncWithFiles(library.value, items);
  if (added.length) {
    mutate(() => synced);
    showToast(foundMessage(added.length));
  } else {
    showToast('No new files');
  }
  void fillMissingMetadata();
}

let metadataRunning = false;

/** Reads title/artist from GP files once and stores them in library.json. */
async function fillMissingMetadata(): Promise<void> {
  if (metadataRunning) return;
  metadataRunning = true;
  try {
    const { readScoreMeta } = await import('./meta');
    for (const [path, handle] of files.value) {
      const song = library.value.songs[path];
      if (!song || song.title !== undefined || isSheetFile(path)) continue; // PDFs and photos keep their file name
      const meta = await readScoreMeta(handle);
      mutate((lib) => {
        const s = lib.songs[path];
        if (!s || s.title !== undefined) return lib;
        return {
          ...lib,
          songs: { ...lib.songs, [path]: { ...s, title: meta.title, artist: s.artist ?? meta.artist } },
        };
      });
      await new Promise((r) => setTimeout(r, 0)); // keep the UI responsive
    }
  } finally {
    metadataRunning = false;
  }
}

/** Saves pending changes and returns to the start screen. */
export async function closeDirectory(): Promise<void> {
  await flush();
  dir.value = null;
  files.value = new Map();
  pageFiles.value = new Map();
  library.value = emptyLibrary();
  location.hash = '#/today';
}
