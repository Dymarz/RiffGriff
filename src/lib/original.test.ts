import { describe, expect, it } from 'vitest';
import { emptyLibrary, newSong } from './library';
import { originalCandidates, titleWords } from './original';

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
