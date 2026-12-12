// What the app needs from an opened folder and from a place folders come from ("source"), whatever it is.
// Sources today: handle.ts (Chrome, Edge) and browser.ts (Firefox, Safari); all are listed in index.ts.
// demo.ts is the built-in demo: a Folder too, but no source to pick from (the start page has its own button).
// Code outside sources/ asks a folder what it can do (dataLocation, refreshAsks, …), never which source it is.
import { isImageFile, isPdfFile, type LibraryKey } from '../library';

export const LIBRARY_FILE = 'library.json';
export const BACKUP_FILE = 'library.backup.json';
/** Where the originals of edited tab files are kept (a dot folder: the scan skips it). */
export const BACKUP_DIR = '.riffgriff/originals';

/** What the app needs from a file: a FileSystemFileHandle and a picked File both fit. */
export interface FileRef {
  name: string;
  getFile(): Promise<File>;
}

export type SourceId = 'handle' | 'browser' | 'demo';

export interface Folder {
  /** The source it came from; with `name` it identifies the folder's library (locks, other tabs). */
  source: SourceId;
  name: string;
  /**
   * The built-in demo (demo.ts): example data that can be reset; not remembered as the last folder. The app
   * marks it as a demo, so the made-up practice history is never taken for the visitor's own.
   */
  demo?: boolean;
  /** Where library.json is kept: in the folder itself, or in this browser (IndexedDB). */
  dataLocation: 'folder' | 'browser';
  /** Save the library right after opening, so a library.json read from the folder becomes the stored copy. */
  saveOnOpen: boolean;
  /** Library files by '/'-separated path relative to the folder, sorted. */
  scan(): Promise<Map<LibraryKey, FileRef>>;
  /**
   * What the last `scan()` found, also on an earlier visit, without looking into the folder: the app opens with it
   * and scans afterwards. May be out of date. Null if nothing is remembered; absent where a scan costs nothing.
   */
  lastScan?(): Promise<Map<LibraryKey, FileRef> | null>;
  /**
   * Photos and PDFs in hidden folders (names starting with a dot, e.g. `.fotos`), which the library leaves out; the
   * editor offers them as originals. Sorted paths relative to the folder. Absent where a source has none (demo).
   */
  scanHidden?(): Promise<Map<string, FileRef>>;
  readLibrary(): Promise<string | null>;
  writeLibrary(text: string): Promise<void>;
  /** Keeps a copy of the library before it is replaced (library.backup.json, or next to it in the browser). */
  writeBackup(text: string): Promise<void>;
  /**
   * Writes a tab file into the folder (the editor saves with it), creating subfolders as needed. Absent where the
   * app can only read the folder (Firefox, Safari, the demo): the editor offers a download there instead.
   */
  writeFile?(path: LibraryKey, data: Uint8Array): Promise<void>;
  /** Copies a file to `BACKUP_DIR` before it is overwritten for the first time; an existing copy is kept. */
  backupFile?(path: LibraryKey): Promise<void>;
  /** True if looking for new files needs the user to pick the folder again (`refresh` must run from a click). */
  refreshAsks: boolean;
  /**
   * Gets ready for a new `scan()`. If the user has to pick the folder again and picks another one, nothing
   * changes and the other folder's name comes back. A cancelled dialog may leave the promise pending.
   */
  refresh(): Promise<{ otherFolder?: string }>;
  /** Remembers this folder for the next visit (only after it was opened without error). */
  remember(): Promise<void>;
}

/** A place folders come from: the browser's folder access, later e.g. a cloud service. */
export interface FolderSource {
  id: SourceId;
  /** Usable in this browser on this device. */
  available(): boolean;
  /** True if the last folder opens again with one click; otherwise the user picks it again in a dialog. */
  reopens: boolean;
  /** Where its folders keep library.json (see `Folder.dataLocation`). */
  dataLocation: Folder['dataLocation'];
  /** Picking goes through the browser's file upload dialog, which asks whether to "upload" (nothing is sent). */
  uploadDialog: boolean;
  /**
   * Lets the user choose a folder (call from a click). Throws an AbortError when cancelled; a browser file
   * dialog has no reliable cancel signal, so then the promise may also just stay pending.
   */
  pick(): Promise<Folder>;
  /** Opens the folder remembered by `Folder.remember` again (call from a click). Null if there is none. */
  reopen(): Promise<Folder | null>;
  /**
   * Opens the remembered folder without a click, if the browser still allows access (Chrome keeps it while
   * the tab is open, so a reload needs no click). Null if it needs a click (then use `reopen`) or there is none.
   */
  reopenQuietly(): Promise<Folder | null>;
  /** Name of the remembered folder, if any. */
  rememberedName(): Promise<string | null>;
}

/** Dot folders that are the app's or a tool's own, never offered as originals. */
const NOT_ORIGINALS = new Set(['.riffgriff', '.git']);

/** A photo or PDF inside a hidden folder (not the app's own): a possible original. Path relative to the folder. */
export function isHiddenSheet(path: string): boolean {
  const parts = path.split('/');
  const dirs = parts.slice(0, -1);
  return dirs.some((p) => p.startsWith('.')) && !NOT_ORIGINALS.has(dirs[0]) && !parts.at(-1)!.startsWith('.') && (isImageFile(parts.at(-1)!) || isPdfFile(parts.at(-1)!));
}

export function sortedByPath<T>(m: Map<string, T>): Map<string, T> {
  return new Map([...m.entries()].sort(([a], [b]) => a.localeCompare(b)));
}
