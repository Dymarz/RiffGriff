import { describe, expect, it } from 'vitest';
import { emptyLibrary, newSong } from './library';
import { filesIn, originalCandidates, originalPaths, pagePart, photoTree, titleWords, togglePart, togglePartsOf } from './original';
import { isHiddenSheet } from './sources/folder';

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

describe('hidden photo folders', () => {
  it('knows which files are possible originals', () => {
    expect(isHiddenSheet('.fotos/Danza/IMG_2.jpg')).toBe(true);
    expect(isHiddenSheet('Noten/.scans/a.pdf')).toBe(true);
    expect(isHiddenSheet('.fotos/notes.txt')).toBe(false);
    expect(isHiddenSheet('.riffgriff/originals/a.jpg')).toBe(false);
    expect(isHiddenSheet('Klassik/a.jpg')).toBe(false);
    expect(isHiddenSheet('.fotos/._a.jpg')).toBe(false);
  });

  it('builds a tree in reading order', () => {
    const tree = photoTree(['.fotos/Danza/S10.jpg', '.fotos/Danza/S2.jpg', '.fotos/Alt.jpg', '.fotos/Buch 1/x.jpg']);
    expect(tree.map((f) => f.path)).toEqual(['.fotos']);
    const fotos = tree[0];
    expect(fotos.files).toEqual(['.fotos/Alt.jpg']);
    expect(fotos.folders.map((f) => f.name)).toEqual(['Buch 1', 'Danza']);
    expect(filesIn(fotos)).toEqual(['.fotos/Alt.jpg', '.fotos/Buch 1/x.jpg', '.fotos/Danza/S2.jpg', '.fotos/Danza/S10.jpg']);
  });

  it('ticks or unticks a whole folder', () => {
    expect(togglePartsOf(['a'], ['b', 'c'])).toEqual(['a', 'b', 'c']);
    expect(togglePartsOf(['a', 'b'], ['b', 'c'])).toEqual(['a', 'b', 'c']);
    expect(togglePartsOf(['a', 'b', 'c'], ['b', 'c'])).toEqual(['a']);
  });
});
