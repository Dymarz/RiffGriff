import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, THEMES, normalizeTheme } from './theme';

describe('normalizeTheme', () => {
  it('keeps known themes', () => {
    for (const t of THEMES) expect(normalizeTheme(t.id)).toBe(t.id);
  });
  it('falls back to the default for unknown or missing values', () => {
    expect(normalizeTheme(null)).toBe(DEFAULT_THEME);
    expect(normalizeTheme('fretboard')).toBe(DEFAULT_THEME);
    expect(normalizeTheme('spruce')).toBe(DEFAULT_THEME); // removed theme
    expect(normalizeTheme(42)).toBe(DEFAULT_THEME);
  });
  it('defaults to Amp', () => {
    expect(DEFAULT_THEME).toBe('amp');
  });
});
