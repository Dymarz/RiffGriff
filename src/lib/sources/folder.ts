// What the app needs from an opened folder, whatever it comes from. Two sources today:
// - handle.ts (Chrome, Edge): File System Access API, library.json is read from and written to the folder.
// - browser.ts (Firefox, Safari on the desktop): the folder is read via <input webkitdirectory> on every visit;
//   it can't be written, so library.json lives in the browser (IndexedDB).
import type { LibraryKey } from '../library';

export const LIBRARY_FILE = 'library.json';
export const BACKUP_FILE = 'library.backup.json';

/** What the app needs from a file: a FileSystemFileHandle and a picked File both fit. */
export interface FileRef {
  name: string;
  getFile(): Promise<File>;
}

export interface Folder {
  kind: 'handle' | 'browser';
  name: string;
  /** Library files by '/'-separated path relative to the folder, sorted. */
  scan(): Promise<Map<LibraryKey, FileRef>>;
  readLibrary(): Promise<string | null>;
  writeLibrary(text: string): Promise<void>;
  /** Keeps a copy of the library before it is replaced (library.backup.json, or next to it in the browser). */
  writeBackup(text: string): Promise<void>;
  /** Browser folders only: they are rescanned by picking them again, which hands in the new files. */
  replaceFiles?(next: { files: Map<LibraryKey, FileRef>; libraryFile: File | null }): void;
}

export function sortedByPath<T>(m: Map<string, T>): Map<string, T> {
  return new Map([...m.entries()].sort(([a], [b]) => a.localeCompare(b)));
}
