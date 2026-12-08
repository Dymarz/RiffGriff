import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Folder, FolderSource } from './sources';

// store.ts needs a browser (window, sessionStorage); resume only uses these functions of it.
const store = vi.hoisted(() => ({
  wasOpen: true,
  before: 'folder' as 'folder' | 'demo',
  demoFails: false,
  opened: [] as unknown[],
  forgot: 0,
}));
vi.mock('./store', () => ({
  openBeforeReload: () => (store.wasOpen ? store.before : null),
  forgetOpenInThisTab: () => void store.forgot++,
  openFolder: async (f: unknown) => void store.opened.push(f),
  openDemo: async () => {
    if (store.demoFails) throw new Error('offline');
    store.opened.push('demo');
  },
}));
const last = vi.hoisted(() => ({ value: null as { source: FolderSource; name: string } | null }));
vi.mock('./sources', () => ({ lastOpened: async () => last.value }));

const folder = { name: 'Tabs' } as Folder;
function source(quiet: Folder | null, reopen: () => Promise<Folder | null> = async () => folder): FolderSource {
  return { reopenQuietly: async () => quiet, reopen } as unknown as FolderSource;
}

async function load() {
  vi.resetModules();
  return import('./resume');
}

describe('resume after a reload', () => {
  beforeEach(() => {
    store.wasOpen = true;
    store.before = 'folder';
    store.demoFails = false;
    store.opened = [];
    store.forgot = 0;
    last.value = null;
  });

  it('does nothing in a tab where no folder was open', async () => {
    store.wasOpen = false;
    last.value = { source: source(folder), name: 'Tabs' };
    const r = await load();
    expect(r.resume.value.state).toBe('none');
    await r.tryResume();
    expect(store.opened).toEqual([]);
  });

  it('opens the folder without a click when the browser still allows access', async () => {
    last.value = { source: source(folder), name: 'Tabs' };
    const r = await load();
    expect(r.resume.value.state).toBe('checking');
    await r.tryResume();
    expect(store.opened).toEqual([folder]);
    expect(r.resume.value.state).toBe('none');
  });

  it('offers a button when access needs a click, and opens on it', async () => {
    const s = source(null);
    last.value = { source: s, name: 'Tabs' };
    const r = await load();
    await r.tryResume();
    expect(r.resume.value).toEqual({ state: 'offer', source: s, name: 'Tabs' });
    await r.resumeWithClick();
    expect(store.opened).toEqual([folder]);
    expect(r.resume.value.state).toBe('none');
  });

  it('stays on the offer when the dialog is cancelled, and shows other errors', async () => {
    const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' });
    let fail: Error = abort;
    last.value = { source: source(null, () => Promise.reject(fail)), name: 'Tabs' };
    const r = await load();
    await r.tryResume();
    await r.resumeWithClick();
    expect(r.resume.value).toMatchObject({ state: 'offer' });
    expect(r.resume.value).not.toHaveProperty('error');
    fail = new Error('Folder is gone');
    await r.resumeWithClick();
    expect(r.resume.value).toMatchObject({ state: 'offer', error: 'Folder is gone' });
  });

  it('shows the start page when nothing is remembered, or when you leave the offer', async () => {
    let r = await load();
    await r.tryResume();
    expect(r.resume.value.state).toBe('none');
    last.value = { source: source(null), name: 'Tabs' };
    r = await load();
    await r.tryResume();
    r.skipResume();
    expect(r.resume.value.state).toBe('none');
    expect(store.forgot).toBe(1);
  });

  it('opens the demo again without asking, never the last folder', async () => {
    store.before = 'demo';
    last.value = { source: source(folder), name: 'Tabs' };
    const r = await load();
    await r.tryResume();
    expect(store.opened).toEqual(['demo']);
    expect(r.resume.value.state).toBe('none');
  });

  it('shows the start page if the demo cannot be loaded', async () => {
    store.before = 'demo';
    store.demoFails = true;
    const r = await load();
    await r.tryResume();
    expect(store.opened).toEqual([]);
    expect(store.forgot).toBe(1);
    expect(r.resume.value.state).toBe('none');
  });
});
