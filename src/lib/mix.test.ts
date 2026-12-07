import { describe, expect, it } from 'vitest';
import { audible, capoShift, isEmptyMix, normalizeLoopGap, normalizeMix, restMs, tempoAtBar, toggleIn } from './mix';

describe('restMs', () => {
  it('is one 4/4 bar at 120 BPM = 2 s', () => {
    expect(restMs(1, 4 * 960, 120, 100)).toBe(2000);
  });
  it('gets longer when slowed down', () => {
    expect(restMs(2, 4 * 960, 120, 50)).toBe(8000);
  });
  it('handles 6/8 (three quarters)', () => {
    expect(restMs(1, 3 * 960, 60, 100)).toBe(3000);
  });
  it('is 0 without a gap or with nonsense input', () => {
    expect(restMs(0, 3840, 120, 100)).toBe(0);
    expect(restMs(1, 3840, 0, 100)).toBe(0);
  });
});

describe('tempoAtBar', () => {
  const changes = [
    { bar: 0, bpm: 100 },
    { bar: 8, bpm: 140 },
  ];
  it('uses the last change at or before the bar', () => {
    expect(tempoAtBar(90, changes, 7)).toBe(100);
    expect(tempoAtBar(90, changes, 8)).toBe(140);
    expect(tempoAtBar(90, [], 3)).toBe(90);
  });
});

describe('normalizeLoopGap', () => {
  it('accepts only known values', () => {
    expect(normalizeLoopGap(2)).toBe(2);
    expect(normalizeLoopGap(3)).toBe(0);
    expect(normalizeLoopGap('1')).toBe(0);
  });
});

describe('track mix', () => {
  it('drops invalid and duplicate indices', () => {
    expect(normalizeMix({ mute: [2, 2, 9, -1, 'x'], solo: [1.5, 0] }, 3)).toEqual({ mute: [2], solo: [0] });
    expect(normalizeMix(undefined, 3)).toEqual({ mute: [], solo: [] });
  });
  it('toggles indices', () => {
    expect(toggleIn([0, 2], 1)).toEqual([0, 1, 2]);
    expect(toggleIn([0, 2], 2)).toEqual([0]);
  });
  it('solo silences the others, mute wins over solo', () => {
    const mix = { mute: [1], solo: [0, 1] };
    expect(audible(mix, 0)).toBe(true);
    expect(audible(mix, 1)).toBe(false);
    expect(audible(mix, 2)).toBe(false);
    expect(audible({ mute: [], solo: [] }, 2)).toBe(true);
    expect(isEmptyMix({ mute: [], solo: [] })).toBe(true);
  });
});

describe('capoShift', () => {
  it('shifts the sound from the written capo to the chosen one', () => {
    expect(capoShift(3, null)).toBe(0); // as written
    expect(capoShift(3, 0)).toBe(-3); // without capo
    expect(capoShift(3, 1)).toBe(-2);
    expect(capoShift(3, 5)).toBe(2);
    expect(capoShift(0, 2)).toBe(0); // no capo in the file: nothing to move
    expect(capoShift(2, -4)).toBe(-2); // clamped to fret 0
  });
});
