import { describe, expect, it } from 'vitest';
import { checkedIn, markBar, nextOf, nextUnchecked } from './barcheck';

describe('bar check', () => {
  it('marks and unmarks bars, sorted', () => {
    expect(markBar([4, 1], 2, true)).toEqual([1, 2, 4]);
    expect(markBar([1, 2], 2, true)).toEqual([1, 2]);
    expect(markBar([1, 2], 1, false)).toEqual([2]);
  });

  it('drops bars the file no longer has', () => {
    expect([...checkedIn([0, 3, 9, -1, 1.5], 5)]).toEqual([0, 3]);
    expect(checkedIn(undefined, 5).size).toBe(0);
  });

  it('finds the next unchecked bar, wrapping around', () => {
    const c = new Set([0, 1, 3]);
    expect(nextUnchecked(5, c, 1)).toBe(2);
    expect(nextUnchecked(5, c, 4)).toBe(2);
    expect(nextUnchecked(2, new Set([0, 1]), 0)).toBeNull();
  });

  it('finds the next bar of a list', () => {
    expect(nextOf([7, 2, 5], 2)).toBe(5);
    expect(nextOf([7, 2, 5], 7)).toBe(2);
    expect(nextOf([], 0)).toBeNull();
  });
});
