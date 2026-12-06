// UI language. Texts live in src/i18n/<lang>.ts; German must provide every English key (checked by tsc).
import { signal } from '@preact/signals';
import { en, type Messages } from '../i18n/en';
import { de } from '../i18n/de';

export const LANGS = [
  { id: 'en', label: 'English', short: 'EN', locale: 'en-GB' },
  { id: 'de', label: 'Deutsch', short: 'DE', locale: 'de-DE' },
] as const;

export type Lang = (typeof LANGS)[number]['id'];
const STORAGE_KEY = 'riffgriff.lang';
const MESSAGES: Record<Lang, Messages> = { en, de };

export function normalizeLang(value: unknown): Lang | null {
  return LANGS.some((l) => l.id === value) ? (value as Lang) : null;
}

/** First visit: German if the browser prefers German over English, else English. */
export function detectLang(preferred: readonly string[]): Lang {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'de') return 'de';
    if (base === 'en') return 'en';
  }
  return 'en';
}

function readStored(): Lang {
  try {
    const stored = normalizeLang(localStorage.getItem(STORAGE_KEY));
    if (stored) return stored;
  } catch {
    /* no storage: fall through to the browser language */
  }
  if (typeof navigator === 'undefined') return 'en';
  return detectLang(navigator.languages?.length ? navigator.languages : [navigator.language ?? 'en']);
}

/** Like the theme, a per-device preference in localStorage, not in library.json. */
export const lang = signal<Lang>(typeof window === 'undefined' ? 'en' : readStored());

/** The texts of the current language. Reading it in a component re-renders that component on a switch. */
export function t(): Messages {
  return MESSAGES[lang.value];
}

/** Locale for dates and numbers. */
export function locale(): string {
  return LANGS.find((l) => l.id === lang.value)!.locale;
}

export function applyLang(id: Lang = lang.value): void {
  document.documentElement.lang = id;
}

export function setLang(id: Lang): void {
  lang.value = id;
  applyLang(id);
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* storage unavailable: the choice lasts for this session only */
  }
}
