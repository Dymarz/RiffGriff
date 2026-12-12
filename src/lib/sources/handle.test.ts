import { beforeEach, describe, expect, it, vi } from 'vitest';

// Fake handles can't go through IndexedDB's structured clone: a plain map stands in for it.
const db = vi.hoisted(() => new Map<string, unknown>());
vi.mock('idb-keyval', () => ({
  get: async (k: string) => db.get(k),
  set: async (k: string, v: unknown) => void db.set(k, v),
}));
import { handleFolder } from './handle';

type Tree = { [name: string]: string | Tree };

/** A directory handle on a nested object; `reads` counts the folders gone through. */
function fakeDir(tree: Tree, reads = { n: 0 }, name = 'Tabs'): FileSystemDirectoryHandle {
  const file = (n: string) => ({ kind: 'file', name: n, getFile: async () => new File([tree[n] as string], n) });
  const dir = {
    kind: 'directory',
    name,
    tree,
    async *values() {
      reads.n++;
      for (const [n, v] of Object.entries(tree)) yield typeof v === 'string' ? file(n) : fakeDir(v, reads, n);
    },
    async getFileHandle(n: string) {
      if (typeof tree[n] !== 'string') throw new DOMException('missing', 'NotFoundError');
      return file(n);
    },
    async getDirectoryHandle(n: string) {
      if (typeof tree[n] !== 'object') throw new DOMException('missing', 'NotFoundError');
      return fakeDir(tree[n] as Tree, reads, n);
    },
    isSameEntry: async (o: unknown) => (o as { tree: Tree }).tree === tree,
  };
  return dir as unknown as FileSystemDirectoryHandle;
}

const tabs = (): Tree => ({
  'b.gp': 'B',
  'notes.txt': 'x',
  '.riffgriff': { 'old.gp': 'old' },
  Metal: { 'a.gp5': 'A', Live: { 'c.gp': 'C' } },
});

describe('handleFolder', () => {
  beforeEach(() => db.clear());

  it('scans subfolders, sorted, without dot folders and other files', async () => {
    const files = await handleFolder(fakeDir(tabs())).scan();
    expect([...files.keys()]).toEqual(['b.gp', 'Metal/a.gp5', 'Metal/Live/c.gp']);
    expect(await (await files.get('Metal/Live/c.gp')!.getFile()).text()).toBe('C');
  });

  it('knows the last scan on the next visit without going through the folder', async () => {
    const tree = tabs();
    expect(await handleFolder(fakeDir(tree)).lastScan!()).toBeNull();
    await handleFolder(fakeDir(tree)).scan();
    const reads = { n: 0 };
    const last = await handleFolder(fakeDir(tree, reads)).lastScan!();
    expect([...last!.keys()]).toEqual(['b.gp', 'Metal/a.gp5', 'Metal/Live/c.gp']);
    expect(await (await last!.get('Metal/a.gp5')!.getFile()).text()).toBe('A');
    expect(reads.n).toBe(0);
  });

  it('does not use the last scan of another folder with the same name', async () => {
    await handleFolder(fakeDir(tabs())).scan();
    expect(await handleFolder(fakeDir(tabs())).lastScan!()).toBeNull();
  });

  it('keeps the FileRef of a path across scans, so an open song is not loaded again', async () => {
    const tree = tabs();
    await handleFolder(fakeDir(tree)).scan();
    const f = handleFolder(fakeDir(tree));
    const last = await f.lastScan!();
    tree['new.gp'] = 'N';
    delete tree['b.gp'];
    const now = await f.scan();
    expect(now.get('Metal/a.gp5')).toBe(last!.get('Metal/a.gp5'));
    expect(now.has('new.gp')).toBe(true);
    expect(now.has('b.gp')).toBe(false);
  });
});
