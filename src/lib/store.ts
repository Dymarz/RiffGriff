// Global app state (Preact signals) and the debounced library.json writer.
import { computed, signal } from '@preact/signals';
import * as fsx from './fs';
import { t } from './i18n';
import {
  emptyLibrary,
  isSheetFile,
  libraryItems,
  parseLibrary,
  serializeLibrary,
  syncWithFiles,
  type Library,
} from './library';

/** The open folder: written directly (Chrome, Edge) or read only, with library.json in the browser. */
export const folder = signal<fsx.Folder | null>(null);
/** Library key → file. For a photo folder (key ends in "/") this is its first page. */
export const files = signal<Map<string, fsx.FileRef>>(new Map());
/** Photo folder key → its pages in order. */
export const pageFiles = signal<Map<string, fsx.FileRef[]>>(new Map());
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
  const d = folder.value;
  if (!d || saveState.value !== 'pending') return writeChain;
  saveState.value = 'saving';
  const snapshot = library.value;
  writeChain = writeChain
    .then(() => d.writeLibrary(serializeLibrary(snapshot)))
    .then(() => {
      // Only mark saved if nothing changed meanwhile.
      if (library.value === snapshot) saveState.value = 'saved';
      else saveState.value = 'pending';
    })
    .catch((e) => {
      console.error(e);
      saveState.value = 'error';
      showToast(t().store.saveFailed((e as Error).message), 'error', 10000);
    });
  return writeChain;
}

window.addEventListener('pagehide', () => void flush());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flush();
});

// ---------------------------------------------------------------- open folder

/** Loads a folder that already has read/write permission (Chrome, Edge). */
export async function openDirectory(d: FileSystemDirectoryHandle): Promise<void> {
  await openFolder(fsx.handleFolder(d));
  await fsx.rememberDirectory(d);
}

/** Loads a folder picked through the file input (Firefox, Safari); its data lives in the browser. */
export async function openPickedFolder(picked: fsx.PickedFolder): Promise<void> {
  await openFolder(fsx.browserFolder(picked));
  await fsx.rememberBrowserFolder(picked.name);
  void fsx.persistStorage();
}

async function openFolder(f: fsx.Folder): Promise<void> {
  const [text, scanned] = await Promise.all([f.readLibrary(), f.scan()]);
  let lib: Library;
  try {
    lib = parseLibrary(text);
  } catch (e) {
    throw new Error(t().store.damaged(fsx.LIBRARY_FILE, (e as Error).message));
  }
  const items = applyScan(scanned);
  const { library: synced, added } = syncWithFiles(lib, items);
  folder.value = f;
  library.value = synced;
  saveState.value = 'saved';
  // A browser folder saves right away, so a library.json read from the folder becomes its stored copy.
  if (added.length > 0 || text === null || f.kind === 'browser') {
    saveState.value = 'pending';
    await flush();
  }
  if (added.length > 0 && text !== null) {
    showToast(foundMessage(added.length));
  }
  void fillMissingMetadata();
}

/** Sets `files` and `pageFiles` from a folder scan and returns the library keys. */
function applyScan(scanned: Map<string, fsx.FileRef>): string[] {
  const { items, pages } = libraryItems([...scanned.keys()]);
  files.value = new Map(items.map((k) => [k, scanned.get(pages.get(k)?.[0] ?? k)!]));
  pageFiles.value = new Map([...pages].map(([k, ps]) => [k, ps.map((p) => scanned.get(p)!)]));
  return items;
}

function foundMessage(n: number): string {
  return t().store.found(n);
}

/** Looks for new files. A browser folder can't be read again silently: it opens the folder dialog (call from a click). */
export function rescan(): void {
  const f = folder.value;
  if (!f) return;
  if (!f.replaceFiles) {
    void applyRescan(f);
    return;
  }
  fsx.chooseFolderFiles((next) => {
    if (folder.value !== f) return;
    if (next.name !== f.name) {
      showToast(t().store.otherFolder(f.name, next.name), 'warn', 8000);
      return;
    }
    f.replaceFiles!(next);
    void applyRescan(f);
  });
}

async function applyRescan(f: fsx.Folder): Promise<void> {
  const items = applyScan(await f.scan());
  const { library: synced, added } = syncWithFiles(library.value, items);
  if (added.length) {
    mutate(() => synced);
    showToast(foundMessage(added.length));
  } else {
    showToast(t().store.noNew);
  }
  void fillMissingMetadata();
}

/** Downloads the current library.json, e.g. as a backup of the data a browser folder keeps. */
export async function exportLibrary(): Promise<void> {
  const f = folder.value;
  if (!f) return;
  await flush();
  fsx.downloadLibrary(serializeLibrary(library.value), f.name);
}

/** Replaces the library with a library.json file. Throws if the file can't be read. */
export async function importLibrary(file: File): Promise<void> {
  let lib: Library;
  try {
    lib = parseLibrary(await file.text());
  } catch (e) {
    throw new Error(t().store.damaged(file.name, (e as Error).message));
  }
  const { library: synced } = syncWithFiles(lib, [...files.value.keys()]);
  library.value = synced;
  saveState.value = 'pending';
  await flush();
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
  folder.value = null;
  files.value = new Map();
  pageFiles.value = new Map();
  library.value = emptyLibrary();
  location.hash = '#/today';
}
