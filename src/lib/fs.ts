// File System Access API helpers (Chromium only).
import { del, get, set } from 'idb-keyval';
import { isLibraryFile } from './library';

export const LIBRARY_FILE = 'library.json';
const HANDLE_KEY = 'rootDir';

export function isSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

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
  return new Map([...out.entries()].sort(([a], [b]) => a.localeCompare(b)));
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

export async function writeLibraryText(dir: FileSystemDirectoryHandle, text: string): Promise<void> {
  const fh = await dir.getFileHandle(LIBRARY_FILE, { create: true });
  const w = await fh.createWritable();
  await w.write(text);
  await w.close();
}
