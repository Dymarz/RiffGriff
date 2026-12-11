import { describe, expect, it } from 'vitest';
import { barMap, indexesOf, moveBars, moveRange, moveSongBars, nextIds, startIds } from './barmap';
import type { SongEntry } from './library';

const song = (extra: Partial<SongEntry>): SongEntry => ({ tags: [], status: 'learning', source: '', notes: '', addedAt: '2026-12-01', ...extra });

describe('barmap', () => {
  it('follows bars through an insert and a delete', () => {
    const saved = startIds(5);
    const inserted = nextIds(saved, [0, 1, null, 2, 3, 4], []); // empty bar before bar 2
    const deleted = nextIds(inserted, [0, 2, 3, 4, 5], []); // bar 1 deleted
    const map = barMap(saved, deleted)!;
    expect(map.to).toEqual([0, null, 2, 3, 4]);
    expect(moveBars([0, 1, 2, 4], map, true)).toEqual([0, 2, 4]);
  });

  it('is null when nothing moved, also after undoing back', () => {
    const saved = startIds(3);
    expect(barMap(saved, saved)).toBeNull();
    expect(barMap(saved, nextIds(saved, [0, 1, 2], []))).toBeNull();
  });

  it('drops checks of replaced bars but keeps them in ranges', () => {
    const saved = startIds(4);
    const now = nextIds(saved, [0, 1, 2, 3], [2]);
    const map = barMap(saved, now)!;
    expect(moveBars([1, 2], map, true)).toEqual([1]);
    expect(moveRange({ fromBar: 2, toBar: 3 }, map)).toEqual({ fromBar: 2, toBar: 3 });
  });

  it('grows a range with bars put inside and shrinks it with bars taken out', () => {
    const saved = startIds(6);
    const grown = barMap(saved, nextIds(saved, [0, 1, 2, null, 3, 4, 5], []))!;
    expect(moveRange({ fromBar: 2, toBar: 4 }, grown)).toEqual({ fromBar: 2, toBar: 5 });
    const shrunk = barMap(saved, nextIds(saved, [0, 1, 3, 4, 5], []))!;
    expect(moveRange({ fromBar: 2, toBar: 4 }, shrunk)).toEqual({ fromBar: 2, toBar: 3 });
    expect(moveRange({ fromBar: 2, toBar: 2 }, shrunk)).toBeNull();
  });

  it('moves a song’s checks, sections and loop, removing sections that are gone', () => {
    const saved = startIds(6);
    const map = barMap(saved, nextIds(saved, [0, 3, 4, 5], []))!; // bars 1 and 2 deleted
    const s = song({
      checkedBars: [0, 1, 3],
      sections: [
        { id: 'a', name: 'Intro', fromBar: 0, toBar: 1, status: 'new' },
        { id: 'b', name: 'Fill', fromBar: 1, toBar: 2, status: 'new' },
        { id: 'c', name: 'End', fromBar: 4, toBar: 5, status: 'new' },
      ],
      lastPractice: { trackIndex: 0, loop: { fromBar: 3, toBar: 5 }, tempoPercent: 80 },
    });
    const { patch, removed } = moveSongBars(s, map);
    expect(patch.checkedBars).toEqual([0, 1]);
    expect(patch.sections!.map((x) => [x.id, x.fromBar, x.toBar])).toEqual([
      ['a', 0, 0],
      ['c', 2, 3],
    ]);
    expect(removed).toBe(1);
    expect(patch.lastPractice!.loop).toEqual({ fromBar: 1, toBar: 3 });
    expect(moveSongBars(s, map, [2]).patch.checkedBars).toEqual([2]);
    expect(moveSongBars(song({}), map).patch).toEqual({});
  });

  it('finds bars by id', () => {
    const saved = startIds(3);
    const now = nextIds(saved, [2, 0], []);
    expect(indexesOf([saved.ids[0], saved.ids[1], saved.ids[2]], now)).toEqual([0, 1]);
  });
});
