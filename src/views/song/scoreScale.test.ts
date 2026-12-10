import { afterEach, describe, expect, it } from 'vitest';
import { DESKTOP_SCORE_SCALE_KEY, SCORE_SCALE_KEY, loadScoreScale, saveScoreScale, stepScale } from './scoreScale';

describe('score scale', () => {
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it('defaults: 80 % on a phone, 100 % on a computer', () => {
    expect(loadScoreScale(true)).toBe(0.8);
    expect(loadScoreScale(false)).toBe(1);
  });

  it('steps within each layout and stops at the ends', () => {
    expect(stepScale(1, 1, false)).toBe(1.15);
    expect(stepScale(1.75, 1, false)).toBe(1.75);
    expect(stepScale(0.7, -1, false)).toBe(0.7);
    expect(stepScale(0.8, -1, true)).toBe(0.7);
    expect(stepScale(0.42, 1, false)).toBe(1.15); // unknown value: step from the default
  });

  it('keeps phone and computer apart', () => {
    const store = new Map<string, string>();
    globalThis.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as unknown as Storage;
    saveScoreScale(1.3, false);
    saveScoreScale(0.6, true);
    expect(store.get(DESKTOP_SCORE_SCALE_KEY)).toBe('1.3');
    expect(store.get(SCORE_SCALE_KEY)).toBe('0.6');
    expect(loadScoreScale(false)).toBe(1.3);
    expect(loadScoreScale(true)).toBe(0.6);
  });
});
