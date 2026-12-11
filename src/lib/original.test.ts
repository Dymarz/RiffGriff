import { describe, expect, it } from 'vitest';
import { emptyLibrary, newSong } from './library';
import { originalCandidates, originalPaths, pagePart, titleWords, togglePart } from './original';

describe('originalCandidates', () => {
  it('puts sheet music of the same folder and title first, and leaves tabs out', () => {
    const lib = emptyLibrary();
    lib.songs['Classical/Romance.gp'] = { ...newSong(), title: 'Spanish Romance' };
    const keys = ['Classical/Romance.gp', 'Books/Album.pdf', 'Scans/Romanza page 1.jpg', 'Classical/Minuet.pdf', 'Scans/Spanish romance/', 'Rock/Riff.gp5'];
    expect(originalCandidates('Classical/Romance.gp', keys, lib)).toEqual([
      'Classical/Minuet.pdf',
      'Scans/Spanish romance/',
      'Books/Album.pdf',
      'Scans/Romanza page 1.jpg',
    ]);
  });

  it('compares words without case and accents', () => {
    expect([...titleWords('Für Élise.pdf')]).toEqual(['fur', 'elise']);
  });
});

describe('several parts as one original', () => {
  it('counts pages across the parts', () => {
    expect(pagePart([1, 3, 1], 1)).toEqual({ part: 0, page: 1 });
    expect(pagePart([1, 3, 1], 4)).toEqual({ part: 1, page: 3 });
    expect(pagePart([1, 3, 1], 5)).toEqual({ part: 2, page: 1 });
    expect(pagePart([1, 3, 1], 6)).toBeNull();
  });

  it('keeps the parts that still exist', () => {
    const has = (k: string) => k !== 'gone.jpg';
    expect(originalPaths({ paths: ['a.jpg', 'gone.jpg', 'b.pdf'] }, has)).toEqual(['a.jpg', 'b.pdf']);
    expect(originalPaths({ path: 'a.jpg' } as never, has)).toEqual(['a.jpg']);
    expect(originalPaths(undefined, has)).toEqual([]);
  });

  it('adds parts at the end and removes them', () => {
    expect(togglePart(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
    expect(togglePart(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });
});
