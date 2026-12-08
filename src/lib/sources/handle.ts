// Chrome and Edge: the folder is opened through the File System Access API and written directly,
// library.json lies in it. The handle is remembered in IndexedDB, so the next visit reopens it with one click.
import { get, set } from 'idb-keyval';
import { isLibraryFile, type LibraryKey } from '../library';
import { BACKUP_FILE, LIBRARY_FILE, sortedByPath, type Folder } from './folder';

const HANDLE_KEY = 'rootDir';

export function canOpenFolder(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickFolderHandle(): Promise<FileSystemDirectoryHandle> {
  return window.showDirectoryPicker({ id: 'riffgriff', mode: 'readwrite' });
}

export async function rememberFolderHandle(dir: FileSystemDirectoryHandle): Promise<void> {
  await set(HANDLE_KEY, dir);
}

export async function rememberedFolderHandle(): Promise<FileSystemDirectoryHandle | undefined> {
  return get<FileSystemDirectoryHandle>(HANDLE_KEY);
}

/** Must be called from a user gesture if permission is not yet granted. */
export async function ensurePermission(dir: FileSystemDirectoryHandle): Promise<boolean> {
  const opts = { mode: 'readwrite' } as const;
  if ((await dir.queryPermission(opts)) === 'granted') return true;
  return (await dir.requestPermission(opts)) === 'granted';
}

/** Recursively collects library files (tabs, PDFs, photos). Keys are '/'-separated paths relative to `dir`. */
async function scanFolder(dir: FileSystemDirectoryHandle): Promise<Map<LibraryKey, FileSystemFileHandle>> {
  const out = new Map<LibraryKey, FileSystemFileHandle>();
  async function walk(d: FileSystemDirectoryHandle, prefix: string) {
    for await (const entry of d.values()) {
      if (entry.name.startsWith('.')) continue;
      if (entry.kind === 'directory') await walk(entry, `${prefix}${entry.name}/`);
      else if (isLibraryFile(entry.name)) out.set(`${prefix}${entry.name}`, entry);
    }
  }
  await walk(dir, '');
  return sortedByPath(out);
}

async function readText(dir: FileSystemDirectoryHandle, name: string): Promise<string | null> {
  try {
    const fh = await dir.getFileHandle(name);
    return await (await fh.getFile()).text();
  } catch (e) {
    if (e instanceof DOMException && e.name === 'NotFoundError') return null;
    throw e;
  }
}

async function writeText(dir: FileSystemDirectoryHandle, name: string, text: string): Promise<void> {
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(text);
  await w.close();
}

export function handleFolder(dir: FileSystemDirectoryHandle): Folder {
  return {
    kind: 'handle',
    name: dir.name,
    scan: () => scanFolder(dir),
    readLibrary: () => readText(dir, LIBRARY_FILE),
    writeLibrary: (text) => writeText(dir, LIBRARY_FILE, text),
    writeBackup: (text) => writeText(dir, BACKUP_FILE, text),
  };
}
