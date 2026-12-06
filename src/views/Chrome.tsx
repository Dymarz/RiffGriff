// Small pieces shared by the app's top bar and the start page.
import { THEMES, normalizeTheme, setTheme, theme } from '../lib/theme';
import { LANGS, lang, normalizeLang, setLang, t } from '../lib/i18n';

export function ThemeSelect() {
  const L = t();
  return (
    <label class="theme-select" title={L.top.theme}>
      <span class="sr-only">{L.top.theme}</span>
      <PaletteIcon />
      <select value={theme.value} onChange={(e) => setTheme(normalizeTheme(e.currentTarget.value))}>
        {THEMES.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** EN/DE. Short codes in the top bar, full names on the start page. */
export function LangSelect({ long = false }: { long?: boolean }) {
  const L = t();
  return (
    <label class="theme-select lang-select" title={L.top.language}>
      <span class="sr-only">{L.top.language}</span>
      <GlobeIcon />
      <select value={lang.value} onChange={(e) => { const v = normalizeLang(e.currentTarget.value); if (v) setLang(v); }}>
        {LANGS.map((l) => (
          <option key={l.id} value={l.id}>
            {long ? l.label : l.short}
          </option>
        ))}
      </select>
    </label>
  );
}

function GlobeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.4-9-7.4z" />
      <circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10" cy="7" r="1" fill="currentColor" />
      <circle cx="14.5" cy="7" r="1" fill="currentColor" /><circle cx="17" cy="10.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function FolderIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}
