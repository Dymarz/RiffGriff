// The demo the app ships in public/demo/ (built by scripts/demo_files.py): self-written and public domain pieces
// with example data. Its files come from the app's own server, listed in demo/index.json (a static host can't
// list a folder). library.json is read from there only on the first visit, with every date moved so that the
// day it was written for (index.json's `anchor`) becomes today. From then on it lives in this browser
// (IndexedDB), so practising in the demo never changes the shipped file; `resetDemo` deletes the browser's copy.
import { del, get, set } from 'idb-keyval';
import { todayKey, type LibraryKey } from '../library';
import { daysBetween, shiftDates } from '../demodata';
import { t } from '../i18n';
import { LIBRARY_FILE, type FileRef, type Folder } from './folder';

/** Not `library:<name>` like browser.ts: a real folder called "Demo" must not share the demo's data. */
const LIBRARY_KEY = 'demoLibrary';
const BACKUP_KEY = 'demoLibrary:backup';
/** The folder name shown in the top bar; also identifies the demo's library for other tabs (store.ts). */
const NAME = 'Demo';

interface DemoIndex {
  /** The day the example data was written for, 'YYYY-MM-DD'. */
  anchor: string;
  /** Library files by path relative to demo/. */
  files: string[];
}

/** URL of a file in the demo folder, relative to the app (it may be served from a sub-path). */
function demoUrl(path: string): string {
  return new URL(`demo/${path.split('/').map(encodeURIComponent).join('/')}`, document.baseURI).href;
}

async function fetchOk(path: string): Promise<Response> {
  const res = await fetch(demoUrl(path)).catch(() => null);
  if (!res?.ok) throw new Error(t().demo.loadFailed);
  return res;
}

function fileRef(path: string): FileRef {
  const name = path.split('/').pop()!;
  let file: Promise<File> | null = null;
  return {
    name,
    getFile: () =>
      (file ??= fetchOk(path)
        .then((res) => res.blob())
        .then((blob) => new File([blob], name, { type: blob.type }))
        .catch((e: unknown) => {
          file = null; // try again next time, e.g. back online
          throw e;
        })),
  };
}

/** The shipped library.json, with its dates moved to today. */
async function freshLibrary(anchor: string): Promise<string> {
  const lib: unknown = await (await fetchOk(LIBRARY_FILE)).json();
  return JSON.stringify(shiftDates(lib, daysBetween(anchor, todayKey())), null, 2);
}

export async function demoFolder(): Promise<Folder> {
  const index = (await (await fetchOk('index.json')).json()) as DemoIndex;
  const files = new Map<LibraryKey, FileRef>(index.files.map((path) => [path, fileRef(path)]));
  return {
    source: 'demo',
    name: NAME,
    demo: true,
    dataLocation: 'browser',
    // The first visit's library (dates moved to today) is saved at once, so it stays the same from then on.
    saveOnOpen: true,
    scan: async () => files,
    readLibrary: async () => (await get<string>(LIBRARY_KEY)) ?? freshLibrary(index.anchor),
    writeLibrary: (text) => set(LIBRARY_KEY, text),
    writeBackup: (text) => set(BACKUP_KEY, text),
    refreshAsks: false,
    refresh: async () => ({}),
    // Not remembered: the start page keeps offering the visitor's own folder.
    remember: async () => {},
  };
}

/** Deletes what the demo kept in this browser; the next `demoFolder()` starts from the shipped example data. */
export async function resetDemo(): Promise<void> {
  await Promise.all([del(LIBRARY_KEY), del(BACKUP_KEY)]);
}
