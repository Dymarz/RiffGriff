// Firefox and Safari on a computer, all browsers on iPhone and iPad: the folder is read through a file input on every visit. It can't be
// written, so library.json lives in the browser (IndexedDB). A library.json in the folder is only read once,
// as the starting point, when the browser has none for that folder yet. Only the folder's name is remembered.
import { get, set } from 'idb-keyval';
import { isLibraryFile, type LibraryKey } from '../library';
import { chooseFiles } from '../dialogs';
import { LIBRARY_FILE, isHiddenSheet, sortedByPath, type FileRef, type Folder, type FolderSource } from './folder';

const BROWSER_FOLDER_KEY = 'browserFolder';
const browserLibraryKey = (name: string) => `library:${name}`;

/**
 * Whether `<input webkitdirectory>` really opens a folder dialog. Phones and tablets have the property even where
 * the dialog can't pick a folder, so it alone says nothing. iPhone and iPad can since Safari 18.4 (every browser
 * there runs on Apple's engine; an iPad calls itself a Mac, so touch tells them apart); the global `Iterator`
 * arrived in the same version. Elsewhere a fine pointer stands for a computer.
 */
export function canPickFolder(b: { vendor: string; touch: boolean; finePointer: boolean; hasIterator: boolean }): boolean {
  return b.vendor.startsWith('Apple') && b.touch ? b.hasIterator : b.finePointer;
}

export const browserSource: FolderSource = {
  id: 'browser',
  available: () =>
    typeof window !== 'undefined' &&
    'webkitdirectory' in HTMLInputElement.prototype &&
    canPickFolder({
      vendor: navigator.vendor,
      touch: navigator.maxTouchPoints > 0,
      finePointer: window.matchMedia('(any-pointer: fine)').matches,
      hasIterator: 'Iterator' in globalThis,
    }),
  reopens: false,
  dataLocation: 'browser',
  uploadDialog: true,
  pick: () => new Promise((resolve) => chooseFolderFiles((picked) => resolve(browserFolder(picked)))),
  // Only the name is remembered: the folder has to be picked again.
  reopen: () => browserSource.pick(),
  // The browser lets a page read a folder only after the user picked it in the dialog.
  reopenQuietly: async () => null,
  rememberedName: async () => (await get<string>(BROWSER_FOLDER_KEY)) ?? null,
};

export interface PickedFolder {
  name: string;
  /** Library files by path relative to the folder. */
  files: Map<LibraryKey, FileRef>;
  /** The folder's own library.json, if there is one. */
  libraryFile: File | null;
  /** Photos and PDFs in hidden folders (`isHiddenSheet`), offered as originals in the editor. */
  hidden: Map<string, FileRef>;
}

/** Splits the files of a folder input into library files and the root library.json. */
export function pickedFolder(picked: { file: File; path: string }[]): PickedFolder | null {
  if (picked.length === 0) return null;
  const name = picked[0].path.split('/')[0];
  const files = new Map<LibraryKey, FileRef>();
  const hidden = new Map<string, FileRef>();
  let libraryFile: File | null = null;
  for (const { file, path } of picked) {
    const rel = path.split('/').slice(1);
    if (rel.length > 0 && isHiddenSheet(rel.join('/'))) hidden.set(rel.join('/'), fileRef(file));
    if (rel.length === 0 || rel.some((part) => part.startsWith('.'))) continue;
    const key = rel.join('/');
    if (key === LIBRARY_FILE) libraryFile = file;
    else if (isLibraryFile(file.name)) files.set(key, fileRef(file));
  }
  return { name, files: sortedByPath(files), libraryFile, hidden: sortedByPath(hidden) };
}

function fileRef(file: File): FileRef {
  return { name: file.name, getFile: async () => file };
}

/**
 * Opens the browser's folder dialog and calls `onPicked` once files are chosen. Call from a click.
 * Cancelling calls nothing (see `chooseFiles`).
 */
function chooseFolderFiles(onPicked: (folder: PickedFolder) => void): void {
  chooseFiles({ webkitdirectory: true, multiple: true }, (input) => {
    const picked = pickedFolder([...(input.files ?? [])].map((file) => ({ file, path: file.webkitRelativePath || file.name })));
    if (picked) onPicked(picked);
  });
}

export function browserFolder(picked: PickedFolder): Folder {
  const key = browserLibraryKey(picked.name);
  let { files, libraryFile, hidden } = picked;
  return {
    source: 'browser',
    name: picked.name,
    dataLocation: 'browser',
    // A library.json read from the folder is saved at once, so it becomes the browser's copy.
    saveOnOpen: true,
    scan: async () => files,
    scanHidden: async () => hidden,
    async readLibrary() {
      const stored = await get<string>(key);
      if (stored !== undefined) return stored;
      return libraryFile ? libraryFile.text() : null;
    },
    writeLibrary: (text) => set(key, text),
    writeBackup: (text) => set(`${key}:backup`, text),
    // The folder can't be read again silently: pick it again, which hands in the new files.
    refreshAsks: true,
    refresh: () =>
      new Promise((resolve) =>
        chooseFolderFiles((next) => {
          if (next.name !== picked.name) return resolve({ otherFolder: next.name });
          files = next.files;
          libraryFile = next.libraryFile;
          hidden = next.hidden;
          resolve({});
        }),
      ),
    async remember() {
      await set(BROWSER_FOLDER_KEY, picked.name);
      void persistStorage();
    },
  };
}

/** Asks the browser not to evict the stored library under storage pressure. */
async function persistStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* not available: the data stays, just without the guarantee */
  }
}
