// All folder sources, and which folder was opened last. To add a source (e.g. a cloud service), write a
// FolderSource in its own file here and add it to SOURCES; the start page builds its buttons from this list.
import { get, set } from 'idb-keyval';
import { handleSource } from './handle';
import { browserSource } from './browser';
import type { Folder, FolderSource, SourceId } from './folder';

export type { FileRef, Folder, FolderSource, SourceId } from './folder';
export { LIBRARY_FILE } from './folder';

export const SOURCES: readonly FolderSource[] = [handleSource, browserSource];

const LAST_KEY = 'lastFolder';

/** The sources usable here, in the order of SOURCES. Empty e.g. in Firefox on Android and before iOS 18.4. */
export function availableSources(): FolderSource[] {
  return SOURCES.filter((s) => s.available());
}

/**
 * The folder opened last, if its source is usable here. Before this was stored, each source only
 * remembered its own folder: then the first usable source with a remembered folder counts.
 */
export async function lastOpened(sources = availableSources()): Promise<{ source: FolderSource; name: string } | null> {
  const last = await get<{ source: SourceId; name: string }>(LAST_KEY);
  const source = last && sources.find((s) => s.id === last.source);
  if (source) {
    const name = await source.rememberedName();
    if (name) return { source, name };
  }
  for (const s of sources) {
    const name = await s.rememberedName();
    if (name) return { source: s, name };
  }
  return null;
}

/** Remembers an opened folder for the next visit: in its source and as the one opened last. */
export async function rememberOpened(f: Folder): Promise<void> {
  await f.remember();
  await set(LAST_KEY, { source: f.source, name: f.name });
}
