import { describe, expect, it } from 'vitest';
import { beatsPerBar, clickChannel, clickNotes, clickProgram, denominatorOf, normalizeTabClick } from './tabclick';

describe('tab click', () => {
  it('reads settings with defaults', () => {
    expect(normalizeTabClick(undefined)).toEqual({ accent: 'bar', volume: 80 });
    expect(normalizeTabClick({ sound: 'gong', accent: 'beats', volume: 150 })).toEqual({ accent: 'beats', volume: 100 });
  });
  it('plays the kit: the accent level on the first beat', () => {
    const s = normalizeTabClick({ accent: 'bar' });
    expect(clickNotes(0, 4, 4, s, 'woodblock')[0]).toEqual({ key: 76, velocity: 127, at: 0 });
    expect(clickNotes(1, 4, 4, s, 'woodblock')[0]).toEqual({ key: 77, velocity: 100, at: 0 });
    expect(clickNotes(0, 4, 4, { ...s, accent: 'none' }, 'hihat')[0]).toEqual({ key: 42, velocity: 100, at: 0 });
  });
  it('plays an unknown own metronome as the default', () => {
    expect(clickNotes(0, 3, 4, normalizeTabClick({}), 'own:gone')).toEqual([{ key: 42, velocity: 127, at: 0 }]);
  });
  it('falls back to the woodblock until the clicks SoundFont is loaded', () => {
    const s = normalizeTabClick({ accent: 'bar' });
    expect(clickNotes(0, 4, 4, s, 'hihat', false)[0]).toEqual({ key: 91, velocity: 127, at: 0 });
    expect(clickProgram(false)).toEqual({ bank: 0, program: 115 });
    expect(clickProgram(true)).toEqual({ bank: 99, program: 0 });
  });
  it('accents main beats in x/8', () => {
    const s = normalizeTabClick({ accent: 'beats' });
    expect([0, 1, 2, 3, 4, 5].map((b) => clickNotes(b, 6, 8, s, 'hihat')[0].velocity)).toEqual([127, 80, 80, 100, 80, 80]);
    expect([0, 1, 2, 3].map((b) => clickNotes(b, 4, 4, s, 'hihat')[0].velocity)).toEqual([127, 100, 100, 100]);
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
