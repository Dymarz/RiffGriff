import { describe, expect, it } from 'vitest';
import { parseLibrary } from './library';
import {
  addSection,
  chain,
  confirmClean,
  creditLoop,
  followingRange,
  nextSection,
  normalizeSections,
  removeSection,
  sectionLabel,
  sectionsFromMarkers,
  sectionsInLoop,
  targetReached,
  updateSection,
  type Section,
} from './sections';

const sec = (id: string, fromBar: number, toBar: number, extra: Partial<Section> = {}): Section => ({
  id,
  name: id,
  fromBar,
  toBar,
  status: 'new',
  ...extra,
});

describe('normalizeSections', () => {
  it('repairs and sorts entries, drops unusable ones, keeps unknown fields', () => {
    const out = normalizeSections([
      { id: 'b', name: 'Chorus', fromBar: 8, toBar: 15, status: 'learning', color: 'red' },
      { id: 'a', name: 'Intro', fromBar: 0, toBar: 7, status: 'bogus' },
      { name: 'broken', fromBar: 5, toBar: 2 },
      { name: 'no bars' },
      null,
    ]);
    expect(out.map((s) => s.id)).toEqual(['a', 'b']);
    expect(out[0].status).toBe('new');
    expect(out[1].color).toBe('red');
  });

  it('returns [] for non-arrays', () => {
    expect(normalizeSections('x')).toEqual([]);
  });

  it('is applied by parseLibrary only when sections exist', () => {
    const lib = parseLibrary(
      JSON.stringify({ songs: { a: { sections: [{ id: 'x', fromBar: 0, toBar: 1, status: 'mastered' }] }, b: {} } }),
    );
    expect(lib.songs.a.sections?.[0].status).toBe('mastered');
    expect('sections' in lib.songs.b).toBe(false);
  });
});

describe('editing', () => {
  it('adds sorted, updates and removes', () => {
    let list = addSection([sec('late', 10, 12)], { fromBar: 2, toBar: 4 }, 'Verse');
    expect(list.map((s) => s.name)).toEqual(['Verse', 'late']);
    const id = list[0].id;
    list = updateSection(list, id, { fromBar: 20, toBar: 22 });
    expect(list.map((s) => s.fromBar)).toEqual([10, 20]);
    list = removeSection(list, id);
    expect(list).toHaveLength(1);
  });

  it('suggests the next range right behind, just as long', () => {
    expect(followingRange({ fromBar: 0, toBar: 9 }, 40)).toEqual({ fromBar: 10, toBar: 19 });
    expect(followingRange({ fromBar: 4, toBar: 4 }, 40)).toEqual({ fromBar: 5, toBar: 5 });
    // cut at the song's end, nothing after the last bar
    expect(followingRange({ fromBar: 30, toBar: 37 }, 40)).toEqual({ fromBar: 38, toBar: 39 });
    expect(followingRange({ fromBar: 30, toBar: 39 }, 40)).toBeNull();
  });

  it('labels unnamed sections by their bars (1-based)', () => {
    expect(sectionLabel(sec('', 0, 3, { name: '  ' }))).toBe('Bars 1–4');
    expect(sectionLabel(sec('', 5, 5, { name: '' }))).toBe('Bar 6');
  });
});

describe('sectionsFromMarkers', () => {
  it('runs each marker until the next one or the end of the song', () => {
    const out = sectionsFromMarkers(
      [
        { bar: 8, name: 'Chorus ' },
        { bar: 0, name: 'Intro' },
        { bar: 16, name: 'Solo' },
        { bar: 99, name: 'out of range' },
      ],
      24,
    );
    expect(out.map((s) => [s.name, s.fromBar, s.toBar])).toEqual([
      ['Intro', 0, 7],
      ['Chorus', 8, 15],
      ['Solo', 16, 23],
    ]);
  });
});

describe('loops and progress', () => {
  const list = [sec('intro', 0, 3), sec('verse', 4, 7, { status: 'learning', cleanTempo: 90 }), sec('chorus', 8, 11)];

  it('finds sections fully covered by a loop', () => {
    expect(sectionsInLoop(list, { fromBar: 4, toBar: 11 })).toEqual(['verse', 'chorus']);
    expect(sectionsInLoop(list, { fromBar: 5, toBar: 11 })).toEqual(['chorus']);
    expect(sectionsInLoop(list, null)).toEqual([]);
  });

  it('credits a repetition to covered sections only', () => {
    const out = creditLoop(list, { fromBar: 0, toBar: 7 }, 80, 'T');
    expect(out[0]).toMatchObject({ status: 'learning', lastTempo: 80, lastPracticed: 'T' });
    expect(out[0].cleanTempo).toBeUndefined(); // playing back proves nothing
    expect(out[1]).toMatchObject({ status: 'learning', cleanTempo: 90, lastTempo: 80 });
    expect(out[2]).toBe(list[2]);
  });

  it('keeps the highest confirmed clean tempo', () => {
    const out = confirmClean(list, { fromBar: 0, toBar: 7 }, 85, 'T');
    expect(out[0]).toMatchObject({ status: 'learning', cleanTempo: 85, cleanAt: 'T', lastPracticed: 'T' });
    expect(out[1]).toMatchObject({ cleanTempo: 90 }); // 90 was confirmed before
    expect(out[2]).toBe(list[2]);
    expect(confirmClean(list, { fromBar: 1, toBar: 2 }, 80, 'T')).toBe(list);
  });

  it('drops the old auto-recorded best tempo', () => {
    const [s] = normalizeSections([{ id: 'a', name: 'A', fromBar: 0, toBar: 3, status: 'learning', bestTempo: 100, lastTempo: 100 }]);
    expect(s).not.toHaveProperty('bestTempo');
    expect(s.lastTempo).toBe(100);
    expect(targetReached({ ...s, targetTempo: 100 })).toBe(false);
  });

  it('returns the same list if nothing is covered', () => {
    expect(creditLoop(list, { fromBar: 1, toBar: 2 }, 80, 'T')).toBe(list);
  });

  it('chains a section with the current loop', () => {
    expect(chain({ fromBar: 4, toBar: 7 }, { fromBar: 8, toBar: 11 })).toEqual({ fromBar: 4, toBar: 11 });
    expect(chain(null, { fromBar: 8, toBar: 11 })).toEqual({ fromBar: 8, toBar: 11 });
  });

  it('reaches the target at a confirmed 100 %, whatever an old file set as target', () => {
    expect(targetReached(sec('a', 0, 1, { cleanTempo: 100 }))).toBe(true);
    expect(targetReached(sec('a', 0, 1, { cleanTempo: 95 }))).toBe(false);
    expect(targetReached(sec('a', 0, 1, { lastTempo: 100 }))).toBe(false); // played back, not confirmed
    expect(targetReached(sec('a', 0, 1, { targetTempo: 80, cleanTempo: 85 }))).toBe(false);
  });
});

describe('nextSection', () => {
  it('prefers learning over new, then least recently practiced, then song order', () => {
    expect(
      nextSection([
        sec('new1', 0, 1),
        sec('l-recent', 2, 3, { status: 'learning', lastPracticed: '2026-12-04T10:00:00' }),
        sec('l-old', 4, 5, { status: 'learning', lastPracticed: '2026-12-01T10:00:00' }),
        sec('done', 6, 7, { status: 'mastered' }),
      ])?.id,
    ).toBe('l-old');
    expect(nextSection([sec('b', 4, 5), sec('a', 0, 1)])?.id).toBe('a');
    expect(
      nextSection([
        sec('reached', 0, 1, { status: 'learning', targetTempo: 100, cleanTempo: 100 }),
        sec('fresh', 2, 3),
      ])?.id,
    ).toBe('fresh');
    expect(nextSection([sec('done', 0, 1, { status: 'mastered' })])).toBeNull();
  });
});
