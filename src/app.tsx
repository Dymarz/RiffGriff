import { closeDirectory, dir, flush, route, saveState, toast } from './lib/store';
import { Start } from './views/Start';
import { Today } from './views/Today';
import { LibraryView } from './views/Library';
import { SongView } from './views/Song';
import { HistoryView } from './views/History';
import { SheetView } from './views/SheetView';
import { isSheetFile } from './lib/library';
import { Logo } from './views/Logo';
import { THEMES, normalizeTheme, setTheme, theme } from './lib/theme';

export function App() {
  if (!dir.value) return <Start />;
  const r = route.value;
  return (
    <div class="shell">
      <header class="topbar">
        <a class="brand" href="#/today">
          <Logo size={26} />
          <span class="brand-name">Riff ’n’ Griff</span>
        </a>
        <nav>
          <a href="#/today" class={r.name === 'today' ? 'active' : ''}>
            Today
          </a>
          <a href="#/library" class={r.name === 'library' ? 'active' : ''}>
            Library
          </a>
          <a href="#/history" class={r.name === 'history' ? 'active' : ''}>
            History
          </a>
        </nav>
        <div class="spacer" />
        <SaveIndicator />
        <ThemeSelect />
        <button class="folder" onClick={() => void closeDirectory()} title="Switch to another folder">
          <FolderIcon />
          {dir.value.name}
        </button>
      </header>
      <main>
        {r.name === 'today' && <Today />}
        {r.name === 'library' && <LibraryView />}
        {r.name === 'history' && <HistoryView />}
        {r.name === 'song' &&
          (isSheetFile(r.path) ? (
            <SheetView key={r.path} path={r.path} />
          ) : (
            <SongView key={`${r.path}?${r.section ?? ''}`} path={r.path} sectionId={r.section} />
          ))}
      </main>
      <Toast />
    </div>
  );
}

function SaveIndicator() {
  const s = saveState.value;
  const label = { saved: 'Saved', pending: 'Unsaved changes', saving: 'Saving…', error: 'Saving failed – retry' }[s];
  return (
    <button class={`save save-${s}`} onClick={() => void flush()} title="Save library.json now">
      {label}
    </button>
  );
}

export function ThemeSelect() {
  return (
    <label class="theme-select" title="Theme">
      <span class="sr-only">Theme</span>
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

function PaletteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.4-9-7.4z" />
      <circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10" cy="7" r="1" fill="currentColor" />
      <circle cx="14.5" cy="7" r="1" fill="currentColor" /><circle cx="17" cy="10.5" r="1" fill="currentColor" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}

function Toast() {
  const t = toast.value;
  if (!t) return null;
  return (
    <div class={`toast toast-${t.kind}`} role="status" onClick={() => (toast.value = null)}>
      {t.text}
    </div>
  );
}
