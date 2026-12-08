// Global app state (Preact signals) and the debounced library.json writer.
import { computed, signal } from '@preact/signals';
import { LIBRARY_FILE, type FileRef, type Folder } from './sources/folder';
import { handleFolder, rememberFolderHandle } from './sources/handle';
import { browserFolder, chooseFolderFiles, persistStorage, rememberBrowserFolder, type PickedFolder } from './sources/browser';
import { downloadLibrary } from './dialogs';
import { t } from './i18n';
import { createSaver, type SaveState } from './saver';
import type { ScoreMeta } from './meta';
import { mergeLibrary } from './merge';
import {
  emptyLibrary,
  isSheetFile,
  libraryItems,
  mostlyOrphaned,
  NewerLibraryError,
  parseLibrary,
  serializeLibrary,
  syncWithFiles,
  type Library,
  type LibraryKey,
} from './library';

/** The open folder: written directly (Chrome, Edge) or read only, with library.json in the browser. */
export const folder = signal<Folder | null>(null);
/** Library key → file. For a photo folder (key ends in "/") this is its first page. */
export const files = signal<Map<LibraryKey, FileRef>>(new Map());
/** Photo folder key → its pages in order. */
export const pageFiles = signal<Map<LibraryKey, FileRef[]>>(new Map());
export const library = signal<Library>(emptyLibrary());
export const saveState = signal<SaveState>('saved');
/** A short message at the bottom; `action` adds a button to it, e.g. Undo. */
export interface ToastAction {
  label: string;
  run: () => void;
}
export const toast = signal<{ text: string; kind: 'info' | 'warn' | 'error'; action?: ToastAction } | null>(null);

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
  | { name: 'song'; path: LibraryKey; section?: string; plan?: string }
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
export function songHref(path: LibraryKey, sectionId?: string, planItem?: string): string {
  const q = new URLSearchParams();
  if (sectionId) q.set('section', sectionId);
  if (planItem) q.set('plan', planItem);
  const query = q.toString();
  return `#/song/${encodeURIComponent(path)}${query ? `?${query}` : ''}`;
}

// ---------------------------------------------------------------- toast

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(text: string, kind: 'info' | 'warn' | 'error' = 'info', ms = 5000, action?: ToastAction) {
  toast.value = { text, kind, action };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = null), ms);
}

// ---------------------------------------------------------------- persistence

/** What this tab last read from or wrote to the folder: the base for merging others' changes. */
let stored: { text: string | null; lib: Library } = { text: null, lib: emptyLibrary() };

/** Other tabs and windows of the app: told after each write, so they pick up the change. */
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('riffgriff-library');
const folderId = (f: Folder) => `${f.kind}:${f.name}`;

/** Runs `fn` while no other tab of this origin reads or writes the same folder's library. */
function withLock<R>(f: Folder, fn: () => Promise<R>): Promise<R> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? locks.request(`riffgriff:${folderId(f)}`, fn) : fn();
}

/**
 * Writes the library. If library.json changed since this tab last read or wrote it (another tab,
 * window or computer), the changes are merged first instead of overwritten.
 */
async function writeMerged(f: Folder, lib: Library): Promise<Library> {
  const out = await withLock(f, async () => {
    const now = await f.readLibrary();
    let merged = lib;
    if (now !== null && now !== stored.text) {
      let theirs: Library | null = null;
      try {
        theirs = parseLibrary(now);
      } catch (e) {
        if (e instanceof NewerLibraryError) throw new Error(t().store.newer);
        // Damaged meanwhile: our copy replaces it.
      }
      if (theirs) merged = mergeLibrary(stored.lib, lib, theirs);
    }
    const text = serializeLibrary(merged);
    await f.writeLibrary(text);
    stored = { text, lib: merged };
    return merged;
  });
  if (out !== lib && folder.peek() === f) {
    // Changes made here while writing are put on top of the merged result.
    library.value = library.value === lib ? out : mergeLibrary(lib, library.value, out);
  }
  channel?.postMessage(folderId(f));
  return out;
}

/** Picks up library.json written by another tab or computer, if this tab has nothing unsaved. */
async function reloadIfChanged(): Promise<void> {
  const f = folder.peek();
  if (!f || saver.isDirty() || saveState.peek() === 'saving') return;
  const text = await withLock(f, () => f.readLibrary());
  if (text === null || text === stored.text || folder.peek() !== f || saver.isDirty()) return;
  let theirs: Library;
  try {
    theirs = parseLibrary(text);
  } catch {
    return; // newer or damaged: leave it alone until this tab writes (which then reports it)
  }
  stored = { text, lib: theirs };
  const { library: synced } = syncWithFiles(theirs, [...files.peek().keys()]);
  library.value = synced;
  saver.markSaved(theirs);
  if (synced !== theirs) saver.schedule();
}

channel?.addEventListener('message', (e) => {
  const f = folder.peek();
  if (f && e.data === folderId(f)) void reloadIfChanged();
});

const saver = createSaver<Library>({
  get: () => library.value,
  target: () => {
    const f = folder.value;
    return f ? (lib) => writeMerged(f, lib) : null;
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
  else void reloadIfChanged(); // e.g. written meanwhile on another computer and synced by a cloud client
});
// Leaving while the last write failed would lose data: let the browser ask.
window.addEventListener('beforeunload', (e) => {
  void saveAll();
  if (saveState.value === 'error') e.preventDefault();
});

// ---------------------------------------------------------------- open folder

/** Loads a folder that already has read/write permission (Chrome, Edge). */
export async function openFolderHandle(d: FileSystemDirectoryHandle): Promise<void> {
  await openFolder(handleFolder(d));
  await rememberFolderHandle(d);
}

/** Loads a folder picked through the file input (Firefox, Safari); its data lives in the browser. */
export async function openPickedFolder(picked: PickedFolder): Promise<void> {
  await openFolder(browserFolder(picked));
  await rememberBrowserFolder(picked.name);
  void persistStorage();
}

async function openFolder(f: Folder): Promise<void> {
  const [text, scanned] = await Promise.all([f.readLibrary(), f.scan()]);
  let lib: Library;
  try {
    lib = parseLibrary(text);
  } catch (e) {
    if (e instanceof NewerLibraryError) throw new Error(t().store.newer);
    throw new Error(t().store.damaged(LIBRARY_FILE, (e as Error).message));
  }
  const items = applyScan(scanned, lib);
  const { library: synced, added } = syncWithFiles(lib, items);
  stored = { text, lib };
  folder.value = f;
  library.value = synced;
  // A browser folder saves right away, so a library.json read from the folder becomes its stored copy.
  if (added.length > 0 || text === null || f.kind === 'browser') await flush();
  else saver.markSaved(synced);
  const missing = Object.keys(lib.songs).filter((p) => !items.includes(p)).length;
  if (mostlyOrphaned(missing, Object.keys(lib.songs).length)) {
    showToast(t().store.mostlyOrphaned(missing, Object.keys(lib.songs).length, f.name), 'warn', 15000);
  } else if (added.length > 0 && text !== null) {
    showToast(foundMessage(added.length));
  }
  void fillMissingMetadata();
}

/** Sets `files` and `pageFiles` from a folder scan and returns the library keys. */
function applyScan(scanned: Map<LibraryKey, FileRef>, lib: Library): LibraryKey[] {
  const groups = new Set(Object.keys(lib.songs).filter((k) => k.endsWith('/')));
  const { items, pages } = libraryItems([...scanned.keys()], groups);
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
  chooseFolderFiles((next) => {
    if (folder.value !== f) return;
    if (next.name !== f.name) {
      showToast(t().store.otherFolder(f.name, next.name), 'warn', 8000);
      return;
    }
    f.replaceFiles!(next);
    void applyRescan(f);
  });
}

async function applyRescan(f: Folder): Promise<void> {
  const items = applyScan(await f.scan(), library.value);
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
  downloadLibrary(serializeLibrary(library.value), f.name);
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
  let batch: [LibraryKey, ScoreMeta][] = [];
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
      const [path, file] = todo[i];
      batch.push([path, await readScoreMeta(file)]);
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
export async function closeFolder(): Promise<boolean> {
  await saveAll();
  if (saver.isDirty() && !confirm(t().store.closeUnsaved)) return false;
  saver.cancel();
  folder.value = null;
  files.value = new Map();
  pageFiles.value = new Map();
  library.value = emptyLibrary();
  stored = { text: null, lib: library.value };
  saver.markSaved(library.value);
  location.hash = '#/today';
  return true;
}
