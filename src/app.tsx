import { closeDirectory, dir, flush, route, saveState, toast } from './lib/store';
import { Start } from './views/Start';
import { Today } from './views/Today';
import { LibraryView } from './views/Library';
import { SongView } from './views/Song';
import { HistoryView } from './views/History';

export function App() {
  if (!dir.value) return <Start />;
  const r = route.value;
  return (
    <div class="shell">
      <header class="topbar">
        <a class="brand" href="#/today">
          <img src="icon.svg" alt="" width={24} height={24} />
          RiffGriff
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
        <button class="folder" onClick={() => void closeDirectory()} title="Switch to another folder">
          <FolderIcon />
          {dir.value.name}
        </button>
      </header>
      <main>
        {r.name === 'today' && <Today />}
        {r.name === 'library' && <LibraryView />}
        {r.name === 'history' && <HistoryView />}
        {r.name === 'song' && <SongView key={`${r.path}?${r.section ?? ''}`} path={r.path} sectionId={r.section} />}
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
