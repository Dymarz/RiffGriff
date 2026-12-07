import { describe, expect, it } from 'vitest';
import { beatsPerBar, clickChannel, clickNote, denominatorOf, normalizeTabClick } from './tabclick';

describe('tab click', () => {
  it('reads settings with defaults', () => {
    expect(normalizeTabClick(undefined)).toEqual({ sound: 'click', accent: 'bar', volume: 80 });
    expect(normalizeTabClick({ sound: 'gong', accent: 'beats', volume: 150 })).toEqual({ sound: 'click', accent: 'beats', volume: 100 });
  });
  it('accents the first beat with the accent key and a harder stroke', () => {
    const s = normalizeTabClick({ sound: 'wood', accent: 'bar' });
    expect(clickNote(0, 4, 4, s)).toEqual({ key: 79, velocity: 127 });
    expect(clickNote(1, 4, 4, s)).toEqual({ key: 72, velocity: 80 });
    expect(clickNote(0, 4, 4, { ...s, accent: 'none' })).toEqual({ key: 72, velocity: 80 });
  });
  it('accents main beats in x/8', () => {
    const s = normalizeTabClick({ accent: 'beats' });
    expect([0, 1, 2, 3, 4, 5].map((b) => clickNote(b, 6, 8, s).velocity)).toEqual([127, 56, 56, 80, 56, 56]);
    expect([0, 1, 2, 3].map((b) => clickNote(b, 4, 4, s).velocity)).toEqual([127, 80, 80, 80]);
  });
  it('finds the beats per bar from the counters', () => {
    expect(beatsPerBar([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2])).toEqual([4, 4, 4, 4, 4, 4, 4, 4, 3, 3, 3]);
    expect(beatsPerBar([0, 0, 1])).toEqual([1, 2, 2]);
    expect(denominatorOf(480)).toBe(8);
    expect(denominatorOf(960)).toBe(4);
  });
  it('picks a free channel, not the drum channel', () => {
    expect(clickChannel([0, 1])).toBe(2);
    expect(clickChannel([0, 8, 9])).toBe(10);
    expect(clickChannel([])).toBe(0);
  });
});
