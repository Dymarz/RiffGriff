import { describe, expect, it } from 'vitest';
import type { Library, SongEntry, Status } from './library';
import { cycleTag, EMPTY_PICK, pickSongs, tagNamed } from './picker';

const song = (title: string, tags: string[], status: Status): SongEntry => ({ title, tags, status, source: '', notes: '', addedAt: '2026-11-01' });
const lib: Library = {
  version: 1,
  songs: {
    'c.gp': song('Cold', ['Metal'], 'refresh'),
    'a.gp': song('Ashen', ['Metal', 'Solo'], 'learning'),
    'r.gp': song('Romance', ['Classical'], 'learning'),
    'gone.gp': song('Gone', ['Metal'], 'learning'),
  },
  sessions: [
    { song: 'a.gp', date: '2026-12-01T19:00:00', minutes: 5, maxTempoPercent: 80 },
    { song: 'c.gp', date: '2026-12-03T19:00:00', minutes: 5, maxTempoPercent: 80 },
  ],
};
const here = new Set(['a.gp', 'c.gp', 'r.gp']);

describe('song picker', () => {
  it('lists songs by title, without missing files', () => {
    expect(pickSongs(lib, here, EMPTY_PICK)).toEqual(['a.gp', 'c.gp', 'r.gp']);
  });
  it('filters by tags, left-out tags, statuses and search', () => {
    expect(pickSongs(lib, here, { ...EMPTY_PICK, tags: ['Metal'], exclude: ['Solo'] })).toEqual(['c.gp']);
    expect(pickSongs(lib, here, { ...EMPTY_PICK, statuses: ['refresh', 'mastered'] })).toEqual(['c.gp']);
    expect(pickSongs(lib, here, { ...EMPTY_PICK, query: 'rom' })).toEqual(['r.gp']);
  });
  it('puts the longest neglected first', () => {
    expect(pickSongs(lib, here, { ...EMPTY_PICK, sort: 'neglected' })).toEqual(['r.gp', 'a.gp', 'c.gp']);
  });
  it('cycles a tag through ✓, ✕ and off', () => {
    const inc = cycleTag(EMPTY_PICK, 'Metal');
    expect(inc.tags).toEqual(['Metal']);
    const exc = cycleTag(inc, 'Metal');
    expect([exc.tags, exc.exclude]).toEqual([[], ['Metal']]);
    expect(cycleTag(exc, 'Metal')).toEqual(EMPTY_PICK);
  });
  it('finds the tag for a routine name', () => {
    expect(tagNamed(['Metal', 'Folk'], ' metal ')).toBe('Metal');
    expect(tagNamed(['Metal'], 'Gig')).toBeUndefined();
  });
});
