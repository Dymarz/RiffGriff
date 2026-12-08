import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { clear, get, set } from 'idb-keyval';
import { lastOpened, rememberOpened } from './index';
import type { Folder, FolderSource, SourceId } from './folder';

/** A source that remembers a folder name under its own key, like the real ones. */
function fakeSource(id: SourceId): FolderSource {
  return {
    id,
    available: () => true,
    reopens: id === 'handle',
    dataLocation: id === 'handle' ? 'folder' : 'browser',
    uploadDialog: id === 'browser',
    pick: () => Promise.reject(new Error('not used')),
    reopen: async () => null,
    reopenQuietly: async () => null,
    rememberedName: async () => (await get<string>(`name:${id}`)) ?? null,
  };
}
const handle = fakeSource('handle');
const browser = fakeSource('browser');

function fakeFolder(source: SourceId, name: string): Folder {
  return {
    source,
    name,
    dataLocation: 'folder',
    saveOnOpen: false,
    scan: async () => new Map(),
    readLibrary: async () => null,
    writeLibrary: async () => {},
    writeBackup: async () => {},
    refreshAsks: false,
    refresh: async () => ({}),
    remember: () => set(`name:${source}`, name),
  };
}

describe('lastOpened', () => {
  beforeEach(() => clear());

  it('is null before anything was opened', async () => {
    expect(await lastOpened([handle, browser])).toBeNull();
  });

  it('returns the folder opened last, from whichever source', async () => {
    await rememberOpened(fakeFolder('handle', 'Tabs'));
    await rememberOpened(fakeFolder('browser', 'Noten'));
    const last = await lastOpened([handle, browser]);
    expect(last?.source.id).toBe('browser');
    expect(last?.name).toBe('Noten');
  });

  it('without the shared entry (older versions) falls back to the first source that remembers one', async () => {
    await set('name:browser', 'Gitarre');
    const last = await lastOpened([handle, browser]);
    expect(last).toMatchObject({ name: 'Gitarre' });
    expect(last?.source.id).toBe('browser');
  });

  it('ignores a last folder whose source is not usable here', async () => {
    await rememberOpened(fakeFolder('browser', 'Noten'));
    await set('name:handle', 'Tabs');
    const last = await lastOpened([handle]);
    expect(last?.source.id).toBe('handle');
    expect(last?.name).toBe('Tabs');
  });
});
