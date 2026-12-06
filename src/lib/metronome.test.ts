import { describe, expect, it } from 'vitest';
import { beatSeconds, currentTaps, isAccent, normalizeMetronome, tapTempo } from './metronome';

describe('normalizeMetronome', () => {
  it('fills defaults and clamps', () => {
    expect(normalizeMetronome(undefined)).toEqual({ bpm: 80, beats: 4 });
    expect(normalizeMetronome({ bpm: 400, beats: 3 })).toEqual({ bpm: 250, beats: 3 });
    expect(normalizeMetronome({ bpm: 10.4, beats: 11 })).toEqual({ bpm: 30, beats: 4 });
  });
});

describe('tapTempo', () => {
  it('needs two taps', () => {
    expect(tapTempo([])).toBeNull();
    expect(tapTempo([1000])).toBeNull();
  });
  it('averages the intervals', () => {
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0, 480, 1000, 1500])).toBe(120);
  });
  it('uses only the last four intervals', () => {
    expect(tapTempo([0, 1000, 2000, 2500, 3000, 3500, 4000])).toBe(120);
  });
  it('starts over after a pause', () => {
    expect(currentTaps([0, 500, 5000, 5600])).toEqual([5000, 5600]);
    expect(tapTempo([0, 500, 5000, 5600])).toBe(100);
    expect(tapTempo([0, 500, 5000])).toBeNull();
  });
});

describe('beats', () => {
  it('accents the first beat of each bar', () => {
    expect([0, 1, 2, 3, 4].map((n) => isAccent(n, 4))).toEqual([true, false, false, false, true]);
    expect(isAccent(0, 1)).toBe(false);
  });
  it('converts BPM to seconds', () => {
    expect(beatSeconds(120)).toBe(0.5);
  });
});
