// Global app state (Preact signals) and the debounced library.json writer.
import { computed, signal } from '@preact/signals';
import * as fsx from './fs';
import { t } from './i18n';
import { createSaver, type SaveState } from './saver';
import type { ScoreMeta } from './meta';
import {
  emptyLibrary,
  isSheetFile,
  libraryItems,
  NewerLibraryError,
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
export const saveState = signal<SaveState>('saved');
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

const saver = createSaver<Library>({
  get: () => library.value,
  target: () => {
    const f = folder.value;
    return f ? (lib) => f.writeLibrary(serializeLibrary(lib)) : null;
  },
  setState: (s) => (saveState.value = s),
  onError: (e) => {
    console.error(e);
    showToast(t().store.saveFailed((e as Error).message), 'error', 10000);
  },
  delayMs: 600,
  maxWaitMs: 5000,
  retryMs: 5000,
});

/** Applies a change to the library and schedules a write of library.json. */
export function mutate(fn: (lib: Library) => Library) {
  const next = fn(library.value);
  if (next === library.value) return;
  library.value = next;
  saver.schedule();
}

/**
 * Writes pending changes now; after a failed write it tries again. Writes are serialized so they
 * never interleave.
 */
export function flush(): Promise<void> {
  return saver.flush();
}

// Open practice views put their running session into the library through these, so it's saved
// before the page goes away or the folder is closed, and once a minute while practising.
const sessionSavers = new Set<() => void>();
const SESSION_SAVE_MS = 60_000;

/**
 * Registers a function that puts the running practice session into the library (via mutate).
 * The returned function ends it: saves the session a last time (unless the folder is closed
 * already, then it was saved before closing) and writes.
 */
export function keepSession(save: () => void): () => void {
  sessionSavers.add(save);
  return () => {
    sessionSavers.delete(save);
    if (!folder.peek()) return;
    save();
    void flush();
  };
}

function saveSessions() {
  for (const save of sessionSavers) save();
}

/** Puts running sessions into the library and writes everything now. */
function saveAll(): Promise<void> {
  saveSessions();
  return flush();
}

setInterval(saveSessions, SESSION_SAVE_MS);
window.addEventListener('pagehide', () => void saveAll());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void saveAll();
});
// Leaving while the last write failed would lose data: let the browser ask.
window.addEventListener('beforeunload', (e) => {
  void saveAll();
  if (saveState.value === 'error') e.preventDefault();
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
    if (e instanceof NewerLibraryError) throw new Error(t().store.newer);
    throw new Error(t().store.damaged(fsx.LIBRARY_FILE, (e as Error).message));
  }
  const items = applyScan(scanned);
  const { library: synced, added } = syncWithFiles(lib, items);
  folder.value = f;
  library.value = synced;
  // A browser folder saves right away, so a library.json read from the folder becomes its stored copy.
  if (added.length > 0 || text === null || f.kind === 'browser') await flush();
  else saver.markSaved(synced);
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

/** Reads a library.json the user picked. Throws (with a message to show) if it isn't one. */
export async function readLibraryFile(file: File): Promise<Library> {
  try {
    return parseLibrary(await file.text(), { requireSongs: true });
  } catch (e) {
    if (e instanceof NewerLibraryError) throw new Error(t().store.newer);
    throw new Error(t().store.notLibrary(file.name, (e as Error).message));
  }
}

/** Replaces the library with one read by `readLibraryFile`, after keeping a backup of the current one. */
export async function replaceLibrary(lib: Library): Promise<void> {
  const f = folder.value;
  if (!f) return;
  await flush();
  await f.writeBackup(serializeLibrary(library.value));
  const { library: synced } = syncWithFiles(lib, [...files.value.keys()]);
  library.value = synced;
  await flush();
  void fillMissingMetadata();
}

/** Progress of reading titles from GP files, null while nothing is being read. */
export const metadataProgress = signal<{ done: number; total: number } | null>(null);
let metadataRunning = false;
const METADATA_BATCH = 200;
const METADATA_BATCH_MS = 2000;

/**
 * Reads title/artist from GP files once and stores them in library.json. Results go into the library
 * in batches: one mutate per file re-rendered the whole library and kept postponing the save.
 */
async function fillMissingMetadata(): Promise<void> {
  if (metadataRunning) return;
  metadataRunning = true;
  const f = folder.peek();
  const todo = [...files.peek()].filter(([path]) => {
    const song = library.peek().songs[path];
    return song && song.title === undefined && !isSheetFile(path); // PDFs and photos keep their file name
  });
  let batch: [string, ScoreMeta][] = [];
  let since = Date.now();
  const commit = () => {
    const found = batch;
    batch = [];
    since = Date.now();
    if (!found.length || folder.peek() !== f) return;
    mutate((lib) => {
      let songs = lib.songs;
      for (const [path, meta] of found) {
        const s = songs[path];
        if (!s || s.title !== undefined) continue;
        if (songs === lib.songs) songs = { ...songs };
        songs[path] = { ...s, title: meta.title, artist: s.artist ?? meta.artist };
      }
      return songs === lib.songs ? lib : { ...lib, songs };
    });
  };
  try {
    if (!todo.length) return;
    const { readScoreMeta } = await import('./meta');
    metadataProgress.value = { done: 0, total: todo.length };
    for (let i = 0; i < todo.length; i++) {
      if (folder.peek() !== f) return; // folder closed or switched
      const [path, handle] = todo[i];
      batch.push([path, await readScoreMeta(handle)]);
      if (batch.length >= METADATA_BATCH || Date.now() - since >= METADATA_BATCH_MS) {
        commit();
        metadataProgress.value = { done: i + 1, total: todo.length };
      }
      await new Promise((r) => setTimeout(r, 0)); // keep the UI responsive
    }
  } finally {
    commit();
    metadataProgress.value = null;
    metadataRunning = false;
  }
}

/**
 * Saves the running session and pending changes and returns to the start screen. If saving fails,
 * asks first; returns false if the folder stays open.
 */
export async function closeDirectory(): Promise<boolean> {
  await saveAll();
  if (saver.isDirty() && !confirm(t().store.closeUnsaved)) return false;
  saver.cancel();
  folder.value = null;
  files.value = new Map();
  pageFiles.value = new Map();
  library.value = emptyLibrary();
  saver.markSaved(library.value);
  location.hash = '#/today';
  return true;
}
