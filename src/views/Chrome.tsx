// Small pieces shared by the app's top bar and the start page.
import { THEMES, normalizeTheme, setTheme, theme } from '../lib/theme';
import { useState } from 'preact/hooks';
import { LANGS, lang, normalizeLang, setLang, t } from '../lib/i18n';
import { closeFolder, flush, saveState } from '../lib/store';
import { useDismiss } from './hooks';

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

/** Top bar: language and theme behind a gear, as two rows of buttons. */
export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const L = t().top;
  return (
    <div class="settings-menu" ref={ref}>
      <button class={`top-icon ${open ? 'active' : ''}`} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)} title={L.settings} aria-label={L.settings}>
        <GearIcon />
      </button>
      {open && (
        <div class="settings-popover" role="dialog" aria-label={L.settings}>
          <Segmented label={L.language} options={LANGS.map((l) => [l.id, l.label])} value={lang.value} onPick={(v) => { const l = normalizeLang(v); if (l) setLang(l); }} />
          <Segmented label={L.theme} options={THEMES.map((th) => [th.id, th.label])} value={theme.value} onPick={(v) => setTheme(normalizeTheme(v))} />
          <a class="settings-link" href="#/settings" onClick={() => setOpen(false)}>
            {L.soundSettings}
            <span aria-hidden="true">›</span>
          </a>
        </div>
      )}
    </div>
  );
}

function Segmented({ label, options, value, onPick }: { label: string; options: [string, string][]; value: string; onPick: (v: string) => void }) {
  return (
    <div class="settings-group">
      <span class="settings-label">{label}</span>
      <div class="segmented" role="radiogroup" aria-label={label}>
        {options.map(([id, name]) => (
          <button key={id} role="radio" aria-checked={id === value} class={id === value ? 'on' : ''} onClick={() => onPick(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Top bar: the open folder and its save state as one pill (saving writes into that folder). */
export function FolderPill({ name, browser }: { name: string; browser: boolean }) {
  const L = t().top;
  const s = saveState.value;
  return (
    <div class={`folder-pill save-${s}`}>
      <button class="folder" onClick={() => void closeFolder()} title={L.switchFolder}>
        <FolderIcon />
        {name}
      </button>
      <span class="pill-divider" aria-hidden="true" />
      <button class="save" onClick={() => void flush()} title={browser ? L.saveTitleBrowser : L.saveTitle}>
        {s === 'saved' && <CheckIcon />}
        {L.save[s]}
      </button>
    </div>
  );
}

function GearIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
