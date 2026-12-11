import { describe, expect, it } from 'vitest';
import { editHref, parseHash, songHref } from './router';

describe('parseHash', () => {
  it('reads the editor route with any path', () => {
    const path = 'Klassik/Danza? (Foto) #1.gp5';
    expect(parseHash(editHref(path))).toEqual({ name: 'edit', path });
  });

  it('knows the main views and falls back to today', () => {
    expect(parseHash('#/library')).toEqual({ name: 'library' });
    expect(parseHash('#/history')).toEqual({ name: 'history' });
    expect(parseHash('#/settings')).toEqual({ name: 'settings' });
    expect(parseHash('#/settings/metronome')).toEqual({ name: 'settings', part: 'metronome' });
    expect(parseHash('#/guide')).toEqual({ name: 'info', page: 'guide' });
    expect(parseHash('')).toEqual({ name: 'today' });
    expect(parseHash('#/nonsense')).toEqual({ name: 'today' });
  });

  it('reads a song with section and plan item', () => {
    expect(parseHash('#/song/Metal%2FIron%20Gallop.gp?section=s1&plan=p2')).toEqual({
      name: 'song',
      path: 'Metal/Iron Gallop.gp',
      section: 's1',
      plan: 'p2',
    });
  });
});

describe('songHref', () => {
  it('round-trips paths with "?", "#", "&" and photo folders', () => {
    for (const path of ['Why?.gp', 'C# & D.pdf', 'Noten/Lagrima/', 'Ä ö/ü.gp5']) {
      expect(parseHash(songHref(path))).toEqual({ name: 'song', path, section: undefined, plan: undefined });
      expect(parseHash(songHref(path, 'a b', 'x'))).toMatchObject({ path, section: 'a b', plan: 'x' });
    }
  });
});
