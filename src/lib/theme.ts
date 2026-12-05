import { signal } from '@preact/signals';

/** Visual themes. Each one is a stylesheet in src/themes/, scoped to :root[data-theme='<id>']. */
export const THEMES = [
  { id: 'manuscript', label: 'Manuscript', themeColor: '#ffffff' },
  { id: 'amp', label: 'Amp', themeColor: '#4d1c19' },
  { id: 'spruce', label: 'Spruce', themeColor: '#2b2118' },
  { id: 'studio', label: 'Studio', themeColor: '#25282e' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];
export const DEFAULT_THEME: ThemeId = 'manuscript';
const STORAGE_KEY = 'riffgriff.theme';

export function normalizeTheme(value: unknown): ThemeId {
  return THEMES.some((t) => t.id === value) ? (value as ThemeId) : DEFAULT_THEME;
}

function readStored(): ThemeId {
  try {
    return normalizeTheme(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

/** The theme is a per-device preference, so it lives in localStorage, not in library.json. */
export const theme = signal<ThemeId>(readStored());

export function applyTheme(id: ThemeId = theme.value): void {
  document.documentElement.dataset.theme = id;
  const color = THEMES.find((t) => t.id === id)!.themeColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

export function setTheme(id: ThemeId): void {
  theme.value = id;
  applyTheme(id);
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* storage unavailable: the choice lasts for this session only */
  }
}
