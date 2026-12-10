import { afterEach, describe, expect, it } from 'vitest';
import { NOTATION_VIEW_KEY, loadNotationView, saveNotationView, staffVisibility } from './notationView';

describe('notation view', () => {
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it('shows notation, tab or both', () => {
    expect(staffVisibility('both')).toEqual({ standard: true, tab: true });
    expect(staffVisibility('score')).toEqual({ standard: true, tab: false });
    expect(staffVisibility('tab')).toEqual({ standard: false, tab: true });
  });

  it('defaults to both without storage or with an unknown value', () => {
    expect(loadNotationView()).toBe('both');
    const store = new Map<string, string>([[NOTATION_VIEW_KEY, 'sideways']]);
    globalThis.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as unknown as Storage;
    expect(loadNotationView()).toBe('both');
    saveNotationView('tab');
    expect(loadNotationView()).toBe('tab');
  });
});
