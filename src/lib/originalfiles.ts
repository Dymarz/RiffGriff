// Originals from outside the opened folder (photos/PDFs anywhere on the computer): Chrome and Edge can keep a
// reference (FileSystemFileHandle) to picked files in IndexedDB, so the editor shows them again on the next visit.
// Per device and browser; the browser asks again for access on a new visit; moved files are gone.
import { del, get, set } from 'idb-keyval';
import type { Folder } from './sources/folder';
import type { LibraryKey } from './library';

export interface LocalOriginal {
  /** In reading order. */
  handles: FileSystemFileHandle[];
  page?: number;
  zoom?: number;
}

/** Whether this browser can remember picked files (else they are shown for the visit only). */
export const canRememberFiles = () => typeof window !== 'undefined' && 'showOpenFilePicker' in window;

const keyOf = (folder: Folder, path: LibraryKey) => `editOriginal:${folder.source}:${folder.name}:${path}`;

export const loadLocalOriginal = (folder: Folder, path: LibraryKey) => get<LocalOriginal>(keyOf(folder, path));
export const saveLocalOriginal = (folder: Folder, path: LibraryKey, o: LocalOriginal) => set(keyOf(folder, path), o);
export const forgetLocalOriginal = (folder: Folder, path: LibraryKey) => del(keyOf(folder, path));

const natural = (a: FileSystemFileHandle, b: FileSystemFileHandle) =>
  a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

/** The file dialog for photos and PDFs; sorted by name ("Seite 2" before "Seite 10"). Empty if cancelled. */
export async function pickOriginalFiles(description: string): Promise<FileSystemFileHandle[]> {
  try {
    const hs = await window.showOpenFilePicker({
      id: 'riffgriff-original',
      multiple: true,
      types: [{ description, accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'], 'application/pdf': ['.pdf'] } }],
    });
    return [...hs].sort(natural);
  } catch (e) {
    if ((e as Error).name === 'AbortError') return [];
    throw e;
  }
}

/** Read access to all of them: 'granted', or 'prompt' (ask with `requestAccess` from a click). */
export async function accessState(handles: FileSystemFileHandle[]): Promise<'granted' | 'prompt'> {
  for (const h of handles) if ((await h.queryPermission({ mode: 'read' })) !== 'granted') return 'prompt';
  return 'granted';
}

/** Must run from a user gesture. */
export async function requestAccess(handles: FileSystemFileHandle[]): Promise<boolean> {
  for (const h of handles) if ((await h.requestPermission({ mode: 'read' })) !== 'granted') return false;
  return true;
}
