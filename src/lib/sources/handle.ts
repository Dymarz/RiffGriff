// Chrome and Edge: the folder is opened through the File System Access API and written directly,
// library.json lies in it. The handle is remembered in IndexedDB, so the next visit reopens it with one click
// (after the browser asks for permission again).
import { get, set } from 'idb-keyval';
import { isLibraryFile, type LibraryKey } from '../library';
import { BACKUP_DIR, BACKUP_FILE, LIBRARY_FILE, isHiddenSheet, sortedByPath, type Folder, type FolderSource } from './folder';
import { t } from '../i18n';

const HANDLE_KEY = 'rootDir';

export const handleSource: FolderSource = {
  id: 'handle',
  available: () => typeof window !== 'undefined' && 'showDirectoryPicker' in window,
  reopens: true,
  dataLocation: 'folder',
  uploadDialog: false,
  pick: async () => handleFolder(await window.showDirectoryPicker({ id: 'riffgriff', mode: 'readwrite' })),
  async reopen() {
    const dir = await get<FileSystemDirectoryHandle>(HANDLE_KEY);
    if (!dir) return null;
    if (!(await ensurePermission(dir))) throw new Error(t().start.accessDenied);
    return handleFolder(dir);
  },
  async reopenQuietly() {
    const dir = await get<FileSystemDirectoryHandle>(HANDLE_KEY);
    if (!dir || (await dir.queryPermission({ mode: 'readwrite' })) !== 'granted') return null;
    return handleFolder(dir);
  },
  rememberedName: async () => (await get<FileSystemDirectoryHandle>(HANDLE_KEY))?.name ?? null,
};

/** Must be called from a user gesture if permission is not yet granted. */
async function ensurePermission(dir: FileSystemDirectoryHandle): Promise<boolean> {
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

/** Photos and PDFs in hidden folders (`isHiddenSheet`): only those folders are walked. */
async function scanHidden(dir: FileSystemDirectoryHandle): Promise<Map<string, FileSystemFileHandle>> {
  const out = new Map<string, FileSystemFileHandle>();
  async function walk(d: FileSystemDirectoryHandle, prefix: string, hidden: boolean) {
    for await (const entry of d.values()) {
      const path = `${prefix}${entry.name}`;
      if (entry.kind === 'directory') {
        // Visible folders are walked too: a hidden folder may sit deeper (Noten/.scans/…). The app's own are skipped.
        const inside = hidden || entry.name.startsWith('.');
        if (inside && !isHiddenSheet(`${path}/x.jpg`)) continue;
        await walk(entry, `${path}/`, inside);
      } else if (hidden && isHiddenSheet(path)) out.set(path, entry);
    }
  }
  await walk(dir, '', false);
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

/** The folder of a '/'-separated path and the file name in it; folders are created if `create`. */
async function parentOf(dir: FileSystemDirectoryHandle, path: string, create: boolean) {
  const parts = path.split('/');
  const name = parts.pop()!;
  let d = dir;
  for (const p of parts) d = await d.getDirectoryHandle(p, { create });
  return { dir: d, name };
}

async function writeBytes(dir: FileSystemDirectoryHandle, path: string, data: Uint8Array<ArrayBuffer> | Blob): Promise<void> {
  const { dir: d, name } = await parentOf(dir, path, true);
  const w = await (await d.getFileHandle(name, { create: true })).createWritable();
  await w.write(data);
  await w.close();
}

async function exists(dir: FileSystemDirectoryHandle, path: string): Promise<boolean> {
  try {
    const { dir: d, name } = await parentOf(dir, path, false);
    await d.getFileHandle(name);
    return true;
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError')) return false;
    throw e;
  }
}

function handleFolder(dir: FileSystemDirectoryHandle): Folder {
  return {
    source: 'handle',
    name: dir.name,
    dataLocation: 'folder',
    saveOnOpen: false,
    scan: () => scanFolder(dir),
    scanHidden: () => scanHidden(dir),
    readLibrary: () => readText(dir, LIBRARY_FILE),
    writeLibrary: (text) => writeText(dir, LIBRARY_FILE, text),
    writeBackup: (text) => writeText(dir, BACKUP_FILE, text),
    writeFile: (path, data) => writeBytes(dir, path, data as Uint8Array<ArrayBuffer>),
    async backupFile(path) {
      const copy = `${BACKUP_DIR}/${path}`;
      if (await exists(dir, copy)) return;
      const { dir: d, name } = await parentOf(dir, path, false);
      await writeBytes(dir, copy, await (await d.getFileHandle(name)).getFile());
    },
    refreshAsks: false,
    refresh: async () => ({}), // scan() reads the folder again
    remember: () => set(HANDLE_KEY, dir),
  };
}
