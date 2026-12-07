// Folder access. Two kinds of folder behind one interface:
// - "handle" (Chrome, Edge): File System Access API, library.json is read from and written to the folder.
// - "browser" (Firefox, Safari on the desktop): the folder is read via <input webkitdirectory> on every visit;
//   it can't be written, so library.json lives in the browser (IndexedDB). A library.json in the folder is
//   only read once, as the starting point, when the browser has none for that folder yet.
import { del, get, set } from 'idb-keyval';
import { isLibraryFile } from './library';

export const LIBRARY_FILE = 'library.json';
export const BACKUP_FILE = 'library.backup.json';
const HANDLE_KEY = 'rootDir';
const BROWSER_FOLDER_KEY = 'browserFolder';
const browserLibraryKey = (name: string) => `library:${name}`;

/** What the app needs from a file: a FileSystemFileHandle and a picked File both fit. */
export interface FileRef {
  name: string;
  getFile(): Promise<File>;
}

export interface Folder {
  kind: 'handle' | 'browser';
  name: string;
  /** Library files by '/'-separated path relative to the folder, sorted. */
  scan(): Promise<Map<string, FileRef>>;
  readLibrary(): Promise<string | null>;
  writeLibrary(text: string): Promise<void>;
  /** Keeps a copy of the library before it is replaced (library.backup.json, or next to it in the browser). */
  writeBackup(text: string): Promise<void>;
  /** Browser folders only: they are rescanned by picking them again, which hands in the new files. */
  replaceFiles?(next: PickedFolder): void;
}

/** Chrome and Edge: open the folder itself, read and write. */
export function canOpenFolder(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

/**
 * Firefox and Safari on a computer: read a folder through a file input. Phones and tablets also know
 * `webkitdirectory`, but can't pick a folder with it, so they are left out (no fine pointer).
 */
export function canReadFolder(): boolean {
  if (typeof window === 'undefined') return false;
  return 'webkitdirectory' in HTMLInputElement.prototype && window.matchMedia('(any-pointer: fine)').matches;
}

export function isSupported(): boolean {
  return canOpenFolder() || canReadFolder();
}

// ---------------------------------------------------------------- handle folders (Chrome, Edge)

export async function pickDirectory(): Promise<FileSystemDirectoryHandle> {
  return window.showDirectoryPicker({ id: 'riffgriff', mode: 'readwrite' });
}

export async function rememberDirectory(dir: FileSystemDirectoryHandle): Promise<void> {
  await set(HANDLE_KEY, dir);
}

export async function rememberedDirectory(): Promise<FileSystemDirectoryHandle | undefined> {
  return get<FileSystemDirectoryHandle>(HANDLE_KEY);
}

export async function forgetDirectory(): Promise<void> {
  await del(HANDLE_KEY);
}

/** Must be called from a user gesture if permission is not yet granted. */
export async function ensurePermission(dir: FileSystemDirectoryHandle): Promise<boolean> {
  const opts = { mode: 'readwrite' } as const;
  if ((await dir.queryPermission(opts)) === 'granted') return true;
  return (await dir.requestPermission(opts)) === 'granted';
}

/** Recursively collects Guitar Pro files and PDFs. Keys are '/'-separated paths relative to `dir`. */
export async function scanTabs(dir: FileSystemDirectoryHandle): Promise<Map<string, FileSystemFileHandle>> {
  const out = new Map<string, FileSystemFileHandle>();
  async function walk(d: FileSystemDirectoryHandle, prefix: string) {
    for await (const entry of d.values()) {
      if (entry.name.startsWith('.')) continue;
      if (entry.kind === 'directory') await walk(entry, `${prefix}${entry.name}/`);
      else if (isLibraryFile(entry.name)) out.set(`${prefix}${entry.name}`, entry);
    }
  }
  await walk(dir, '');
  return sorted(out);
}

export async function readLibraryText(dir: FileSystemDirectoryHandle): Promise<string | null> {
  try {
    const fh = await dir.getFileHandle(LIBRARY_FILE);
    return await (await fh.getFile()).text();
  } catch (e) {
    if (e instanceof DOMException && e.name === 'NotFoundError') return null;
    throw e;
  }
}

export async function writeLibraryText(dir: FileSystemDirectoryHandle, text: string, name = LIBRARY_FILE): Promise<void> {
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(text);
  await w.close();
}

export function handleFolder(dir: FileSystemDirectoryHandle): Folder {
  return {
    kind: 'handle',
    name: dir.name,
    scan: () => scanTabs(dir),
    readLibrary: () => readLibraryText(dir),
    writeLibrary: (text) => writeLibraryText(dir, text),
    writeBackup: (text) => writeLibraryText(dir, text, BACKUP_FILE),
  };
}

// ---------------------------------------------------------------- browser folders (Firefox, Safari)

export interface PickedFolder {
  name: string;
  /** Library files by path relative to the folder, plus the folder's own library.json if there is one. */
  files: Map<string, FileRef>;
  libraryFile: File | null;
}

/** Splits the files of a folder input into library files and the root library.json. */
export function pickedFolder(picked: { file: File; path: string }[]): PickedFolder | null {
  if (picked.length === 0) return null;
  const name = picked[0].path.split('/')[0];
  const files = new Map<string, FileRef>();
  let libraryFile: File | null = null;
  for (const { file, path } of picked) {
    const rel = path.split('/').slice(1);
    if (rel.length === 0 || rel.some((part) => part.startsWith('.'))) continue;
    const key = rel.join('/');
    if (key === LIBRARY_FILE) libraryFile = file;
    else if (isLibraryFile(file.name)) files.set(key, fileRef(file));
  }
  return { name, files: sorted(files), libraryFile };
}

function fileRef(file: File): FileRef {
  return { name: file.name, getFile: async () => file };
}

/**
 * Opens the browser's folder dialog and calls `onPicked` once files are chosen. Call from a click.
 * Cancelling calls nothing (see `chooseFiles`).
 */
export function chooseFolderFiles(onPicked: (folder: PickedFolder) => void): void {
  chooseFiles({ webkitdirectory: true, multiple: true }, (input) => {
    const picked = pickedFolder([...(input.files ?? [])].map((file) => ({ file, path: file.webkitRelativePath || file.name })));
    if (picked) onPicked(picked);
  });
}

export async function rememberBrowserFolder(name: string): Promise<void> {
  await set(BROWSER_FOLDER_KEY, name);
}

export async function rememberedBrowserFolder(): Promise<string | undefined> {
  return get<string>(BROWSER_FOLDER_KEY);
}

export function browserFolder(picked: PickedFolder): Folder {
  const key = browserLibraryKey(picked.name);
  let { files, libraryFile } = picked;
  return {
    kind: 'browser',
    name: picked.name,
    scan: async () => files,
    async readLibrary() {
      const stored = await get<string>(key);
      if (stored !== undefined) return stored;
      return libraryFile ? libraryFile.text() : null;
    },
    writeLibrary: (text) => set(key, text),
    writeBackup: (text) => set(`${key}:backup`, text),
    replaceFiles(next) {
      files = next.files;
      libraryFile = next.libraryFile;
    },
  };
}

/** Asks the browser not to evict the stored library under storage pressure. */
export async function persistStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* not available: the data stays, just without the guarantee */
  }
}

/** Offers library.json as a download. */
export function downloadLibrary(text: string, folderName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `library-${folderName.replace(/[^\w.-]+/g, '_')}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Lets the user pick a JSON file and calls `onChosen` with it. Call from a click. */
export function chooseJsonFile(onChosen: (file: File) => void): void {
  chooseFiles({ accept: '.json,application/json' }, (input) => {
    const file = input.files?.[0];
    if (file) onChosen(file);
  });
}

const CHOOSER = 'data-riffgriff-chooser';

/**
 * Opens a file dialog through a hidden input that stays in the document until files arrive. There is no
 * reliable "cancelled" signal: a `cancel` event can come before the files (seen in Firefox), so it is ignored,
 * and an input left over from a cancelled dialog is removed when the next one opens.
 */
function chooseFiles(
  props: { webkitdirectory?: boolean; multiple?: boolean; accept?: string },
  onChange: (input: HTMLInputElement) => void,
): void {
  document.querySelectorAll(`input[${CHOOSER}]`).forEach((el) => el.remove());
  const input = document.createElement('input');
  input.type = 'file';
  input.hidden = true;
  input.setAttribute(CHOOSER, '');
  input.webkitdirectory = props.webkitdirectory ?? false;
  input.multiple = props.multiple ?? false;
  if (props.accept) input.accept = props.accept;
  input.addEventListener('change', () => {
    input.remove();
    onChange(input);
  });
  document.body.append(input);
  input.click();
}

function sorted<T>(m: Map<string, T>): Map<string, T> {
  return new Map([...m.entries()].sort(([a], [b]) => a.localeCompare(b)));
}
