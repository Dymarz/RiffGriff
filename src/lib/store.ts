// App state of the open folder (Preact signals): its files and library, opening and closing it, and writing
// library.json (debounced, merged with other tabs). Routes are in router.ts, the toast in toast.ts.
import { computed, signal } from '@preact/signals';
import { LIBRARY_FILE, rememberOpened, type FileRef, type Folder } from './sources';
import { demoFolder, resetDemo } from './sources/demo';
import { download, downloadLibrary } from './dialogs';
import { t } from './i18n';
import { showToast } from './toast';
import { noteReady, noteTimes, timed } from './opentimes';
import { createSaver, type SaveState } from './saver';
import type { ScoreMeta } from './meta';
import { mergeLibrary } from './merge';
import {
  editedPath,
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
/** Photos and PDFs in hidden folders (not library entries; offered as originals in the editor). Null until read. */
export const hiddenFiles = signal<Map<string, FileRef> | null>(null);
let hiddenScan: Promise<void> | null = null;

/** Reads the hidden folders once per scan of the folder (`hiddenFiles`). */
export function loadHiddenFiles(): Promise<void> {
  const f = folder.value;
  if (!f) return Promise.resolve();
  hiddenScan ??= (f.scanHidden?.() ?? Promise.resolve(new Map<string, FileRef>()))
    .then((m) => {
      if (folder.value === f) hiddenFiles.value = m;
    })
    .catch(() => {
      hiddenScan = null;
      if (folder.value === f) hiddenFiles.value = new Map();
    });
  return hiddenScan;
}

function forgetHiddenFiles() {
  hiddenScan = null;
  hiddenFiles.value = null;
}
export const library = signal<Library>(emptyLibrary());
export const saveState = signal<SaveState>('saved');
export const existingPaths = computed(() => new Set(files.value.keys()));
export const orphans = computed(() =>
  Object.keys(library.value.songs)
    .filter((p) => !files.value.has(p))
    .sort(),
);

// ---------------------------------------------------------------- persistence

/** What this tab last read from or wrote to the folder: the base for merging others' changes. */
let stored: { text: string | null; lib: Library } = { text: null, lib: emptyLibrary() };

/** Other tabs and windows of the app: told after each write, so they pick up the change. */
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('riffgriff-library');
const folderId = (f: Folder) => `${f.source}:${f.name}`;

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

/** Opens a folder from a source: reads its library and files, and remembers it for the next visit. */
export async function openFolder(f: Folder): Promise<void> {
  await loadFolder(f);
  markOpenInThisTab(f.demo ? 'demo' : 'folder');
  if (!f.demo) await rememberOpened(f);
}

/** Opens the built-in demo (sources/demo.ts). */
export async function openDemo(): Promise<void> {
  await openFolder(await demoFolder());
}

/**
 * Throws the demo's changes away and opens it fresh from the shipped example data. Asks first; returns false
 * if the demo stays as it is.
 */
export async function restartDemo(): Promise<boolean> {
  if (!folder.peek()?.demo || !confirm(t().demo.restartConfirm)) return false;
  // Closing first ends a running practice view, so nothing is written into the fresh library afterwards.
  if (!(await closeFolder())) return false;
  await resetDemo();
  await openDemo();
  return true;
}

// A folder open in this tab (sessionStorage survives a reload, not a new tab): a reload then opens it again
// (resume.ts) instead of showing the start page. "Switch folder" clears it. '1' is a folder, 'demo' the demo.
const OPEN_KEY = 'riffgriff.folderOpen';

function markOpenInThisTab(open: 'folder' | 'demo' | false): void {
  try {
    if (open) sessionStorage.setItem(OPEN_KEY, open === 'demo' ? 'demo' : '1');
    else sessionStorage.removeItem(OPEN_KEY);
  } catch {
    /* storage unavailable: a reload shows the start page */
  }
}

/** What was open in this tab before the page was (re)loaded: a folder, the demo, or nothing. */
export function openBeforeReload(): 'folder' | 'demo' | null {
  try {
    const v = sessionStorage.getItem(OPEN_KEY);
    return v === '1' ? 'folder' : v === 'demo' ? 'demo' : null;
  } catch {
    return null;
  }
}

/** Forget that a folder was open here, so the start page shows (e.g. "Go to the start page" after a reload). */
export function forgetOpenInThisTab(): void {
  markOpenInThisTab(false);
}

async function loadFolder(f: Folder): Promise<void> {
  const last = (await f.lastScan?.()) ?? null;
  const [text, scannedNow] = await Promise.all([timed('library', () => f.readLibrary()), last ? null : timedScan(f)]);
  let lib: Library;
  try {
    lib = parseLibrary(text);
  } catch (e) {
    if (e instanceof NewerLibraryError) throw new Error(t().store.newer);
    throw new Error(t().store.damaged(LIBRARY_FILE, (e as Error).message));
  }
  // Open with the files of the last visit and scan afterwards: going through the folder takes many seconds on
  // Android. Without a library.json there is nothing to show yet (or the folder is gone), so the scan comes first.
  if (last && text !== null) {
    applyScan(last, lib, true);
    stored = { text, lib };
    folder.value = f;
    library.value = lib;
    saver.markSaved(lib);
    noteReady(true);
    void scanAfterOpening(f);
    return;
  }
  const items = applyScan(scannedNow ?? (await timedScan(f)), lib);
  const { library: synced, added } = syncWithFiles(lib, items);
  stored = { text, lib };
  folder.value = f;
  library.value = synced;
  noteReady(false);
  if (added.length > 0 || text === null || f.saveOnOpen) await flush();
  else saver.markSaved(synced);
  if (!warnIfMostlyOrphaned(f, Object.keys(lib.songs).length) && added.length > 0 && text !== null) showToast(foundMessage(added.length));
  void fillMissingMetadata();
}

/** Looks for changes in a folder that was opened with the file list of the last visit. */
async function scanAfterOpening(f: Folder): Promise<void> {
  const before = Object.keys(library.peek().songs).length;
  try {
    await applyRescan(f, 'found');
    if (folder.peek() === f) warnIfMostlyOrphaned(f, before);
  } catch (e) {
    console.error(e);
    if (folder.peek() === f) showToast(t().store.scanFailed((e as Error).message), 'warn', 10000);
  }
}

async function timedScan(f: Folder): Promise<Map<LibraryKey, FileRef>> {
  const scanned = await timed('scan', () => f.scan());
  noteTimes({ files: scanned.size });
  return scanned;
}

/**
 * Most entries have no file: probably the wrong folder. `total`: the entries before new files were added (a wrong
 * folder may bring many). Returns true if it said so.
 */
function warnIfMostlyOrphaned(f: Folder, total: number): boolean {
  const missing = orphans.peek().length;
  if (!mostlyOrphaned(missing, total)) return false;
  showToast(t().store.mostlyOrphaned(missing, total, f.name), 'warn', 15000);
  return true;
}

/**
 * Sets `files` and `pageFiles` from a folder scan and returns the library keys. With `knownOnly`, files without a
 * library entry are left out: an old file list doesn't tell whether they are new or were cleaned up elsewhere.
 */
function applyScan(scanned: Map<LibraryKey, FileRef>, lib: Library, knownOnly = false): LibraryKey[] {
  forgetHiddenFiles();
  const groups = new Set(Object.keys(lib.songs).filter((k) => k.endsWith('/')));
  const { items: all, pages } = libraryItems([...scanned.keys()], groups);
  const items = knownOnly ? all.filter((k) => lib.songs[k]) : all;
  files.value = new Map(items.map((k) => [k, scanned.get(pages.get(k)?.[0] ?? k)!]));
  pageFiles.value = new Map([...pages].map(([k, ps]) => [k, ps.map((p) => scanned.get(p)!)]));
  return items;
}

function foundMessage(n: number): string {
  return t().store.found(n);
}

/** Looks for new files. Some folders ask the user to pick them again (`refreshAsks`): call from a click. */
export async function rescan(): Promise<void> {
  const f = folder.value;
  if (!f) return;
  const { otherFolder } = await f.refresh();
  if (folder.value !== f) return;
  if (otherFolder !== undefined) {
    showToast(t().store.otherFolder(f.name, otherFolder), 'warn', 8000);
    return;
  }
  await applyRescan(f, 'always');
}

/** True while the folder of the open library is being looked through again. */
export const scanning = signal(false);
let newestScan: Promise<void> = Promise.resolve();
let scanCount = 0;

/**
 * Scans the open folder again and takes over what it finds. `tell`: say what came out, say it only if there are new
 * files, or nothing. Of scans running at once only the newest counts (an older one may miss a file just written);
 * the others wait for it.
 */
function applyRescan(f: Folder, tell: 'always' | 'found' | 'never'): Promise<void> {
  const n = ++scanCount;
  const run = async () => {
    scanning.value = true;
    try {
      const scanned = await timedScan(f);
      if (n !== scanCount) return newestScan;
      if (folder.peek() !== f) return;
      const items = applyScan(scanned, library.value);
      const { library: synced, added } = syncWithFiles(library.value, items);
      if (added.length) {
        mutate(() => synced);
        if (tell !== 'never') showToast(foundMessage(added.length));
      } else if (tell === 'always') {
        showToast(t().store.noNew);
      }
      void fillMissingMetadata();
    } finally {
      if (n === scanCount) scanning.value = false;
    }
  };
  return (newestScan = run());
}

/**
 * Saves an edited tab file (Guitar Pro 7 bytes) for the file at `path`. Into the folder where the app may write:
 * a .gp file is overwritten after its original was copied to the backup folder once; other formats get a new .gp
 * file next to them, which then joins the library. Elsewhere the file is offered as a download.
 */
export async function saveTabFile(
  path: LibraryKey,
  bytes: Uint8Array,
  /** False for a piece made here from scratch: its empty first version isn't worth keeping. */
  keepOriginal = true,
): Promise<{ path: LibraryKey; downloaded: boolean }> {
  const f = folder.value;
  const target = editedPath(path, existingPaths.value);
  if (!f?.writeFile) {
    download(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }), target.split('/').pop()!);
    return { path: target, downloaded: true };
  }
  if (target === path && keepOriginal) await f.backupFile?.(path);
  await f.writeFile(target, bytes);
  if (target !== path && folder.value === f) await applyRescan(f, 'never');
  return { path: target, downloaded: false };
}

/**
 * Creates a new tab file (a new piece from the editor). Where the app may write into the folder it is written
 * there and joins the library. Elsewhere (Firefox, Safari, the demo) it only lives in this tab until the editor
 * saves it, which downloads it; it isn't put into the library, as a later scan wouldn't find it.
 */
export async function createTabFile(path: LibraryKey, bytes: Uint8Array): Promise<{ inFolder: boolean }> {
  const f = folder.value;
  if (!f) throw new Error('No folder open');
  if (f.writeFile) {
    await f.writeFile(path, bytes);
    if (folder.value === f) await applyRescan(f, 'never');
    return { inFolder: true };
  }
  const name = path.split('/').pop()!;
  const data = bytes as Uint8Array<ArrayBuffer>;
  const file: FileRef = { name, getFile: async () => new File([data], name, { type: 'application/octet-stream' }) };
  files.value = new Map(files.value).set(path, file);
  return { inFolder: false };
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
/** Files read side by side: most of the time is spent waiting for them (Android). */
const METADATA_PARALLEL = 8;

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
  let started: number | null = null;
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
    started = performance.now();
    metadataProgress.value = { done: 0, total: todo.length };
    let next = 0;
    let done = 0;
    const reader = async () => {
      while (next < todo.length && folder.peek() === f) { // until the folder is closed or switched
        const [path, file] = todo[next++];
        batch.push([path, await readScoreMeta(file)]);
        done++;
        if (batch.length >= METADATA_BATCH || Date.now() - since >= METADATA_BATCH_MS) {
          commit();
          metadataProgress.value = { done, total: todo.length };
        }
        await new Promise((r) => setTimeout(r, 0)); // keep the UI responsive
      }
    };
    await Promise.all(Array.from({ length: METADATA_PARALLEL }, reader));
  } finally {
    commit();
    if (started !== null && folder.peek() === f) noteTimes({ titles: performance.now() - started, titleCount: todo.length });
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
  forgetHiddenFiles();
  library.value = emptyLibrary();
  stored = { text: null, lib: library.value };
  saver.markSaved(library.value);
  markOpenInThisTab(false);
  location.hash = '#/today';
  return true;
}
