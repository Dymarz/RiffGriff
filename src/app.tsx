import { useEffect, useRef } from 'preact/hooks';
import { closeFolder, flush, folder, restartDemo, saveState } from './lib/store';
import { route } from './lib/router';
import { hideToast, toast } from './lib/toast';
import { Start } from './views/Start';
import { Resume } from './views/Resume';
import { resume } from './lib/resume';
import { Today } from './views/Today';
import { LibraryView } from './views/Library';
import { SongView } from './views/Song';
import { EditorView } from './views/Editor';
import { HistoryView } from './views/History';
import { SettingsView } from './views/Settings';
import { SheetView } from './views/SheetView';
import { isSheetFile } from './lib/library';
import { Logo } from './views/Logo';
import { FolderPill, SettingsMenu } from './views/Chrome';
import { t } from './lib/i18n';
import { HeartIcon, InfoContent, InfoTabs, KOFI } from './views/Info';
import { PHONE, useMedia } from './views/hooks';
import { TabBar } from './views/PhoneNav';

/** After switching views, move the focus to the new view's heading (screen readers announce it). */
function useFocusOnRouteChange(key: string) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    requestAnimationFrame(() => {
      const h = document.querySelector<HTMLElement>('main h1, main .info-title, .start .info-title, .start h1');
      if (!h) return;
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
      h.focus({ preventScroll: true });
    });
  }, [key]);
}

export function App() {
  const f = folder.value;
  const r = route.value;
  useFocusOnRouteChange(`${f ? 'open' : 'start'}:${r.name}:${r.name === 'song' || r.name === 'edit' ? r.path : r.name === 'info' ? r.page : ''}`);
  const phone = useMedia(PHONE);
  if (!f) {
    const rs = resume.value;
    if (rs.state === 'checking') return <div class="resume" aria-busy="true" />; // a moment, without flashing the start page
    return rs.state === 'offer' ? <Resume offer={rs} /> : <Start />;
  }
  const L = t();
  return (
    <div class="shell">
      {/* Phones have no top bar: the tab bar and its "More" drawer (PhoneNav.tsx) hold the rest, and the save
          state only shows up when saving failed. */}
      {phone ? (
        <PhoneSaveAlert browser={f.dataLocation === 'browser'} />
      ) : (
        <header class="topbar">
          <a class="brand" href="#/today">
            <Logo size={26} />
            <span class="brand-name">Riff ’n’ Griff</span>
          </a>
          <nav>
            <a href="#/today" class={r.name === 'today' ? 'active' : ''}>
              {L.nav.today}
            </a>
            <a href="#/library" class={r.name === 'library' ? 'active' : ''}>
              {L.nav.library}
            </a>
            <a href="#/history" class={r.name === 'history' ? 'active' : ''}>
              {L.nav.history}
            </a>
          </nav>
          <div class="spacer" />
          <div class="top-tools">
            <a class="support-link" href={KOFI} target="_blank" rel="noopener" title={L.top.support}>
              <HeartIcon />
              <span class="support-text">{L.top.supportLink}</span>
            </a>
            <a class={`top-icon help-link ${r.name === 'info' ? 'active' : ''}`} href="#/guide" title={L.top.help} aria-label={L.top.help}>
              ?
            </a>
            <SettingsMenu />
          </div>
          <FolderPill name={f.name} browser={f.dataLocation === 'browser'} />
        </header>
      )}
      {/* The demo says so on every page but a song's, where the player needs the room. */}
      {f.demo && r.name !== 'song' && r.name !== 'edit' && <DemoBar />}
      <main>
        {r.name === 'today' && <Today />}
        {r.name === 'library' && <LibraryView />}
        {r.name === 'history' && <HistoryView />}
        {r.name === 'settings' && <SettingsView />}
        {r.name === 'info' && (
          <div class="page narrow">
            <InfoTabs page={r.page} />
            <InfoContent page={r.page} />
          </div>
        )}
        {r.name === 'edit' && <EditorView key={r.path} path={r.path} />}
        {r.name === 'song' &&
          (isSheetFile(r.path) ? (
            <SheetView key={r.path} path={r.path} />
          ) : (
            <SongView key={`${r.path}?${r.section ?? ''}`} path={r.path} sectionId={r.section} />
          ))}
      </main>
      {/* A song is a page of its own on a phone: back with ←, its player bar takes the bottom. */}
      {phone && r.name !== 'song' && r.name !== 'edit' && <TabBar />}
      <Toast />
    </div>
  );
}

/** Marks the demo's data as example data, with a way to start over and a way out to your own folder. */
function DemoBar() {
  const L = t().demo;
  const phone = useMedia(PHONE);
  return (
    <div class="demo-bar" role="note">
      <p>{phone ? L.barShort : L.bar}</p>
      <div class="demo-bar-actions">
        <button title={L.restartTitle} onClick={() => void restartDemo()}>
          {L.restart}
        </button>
        <button onClick={() => void closeFolder()}>{L.ownFolder}</button>
      </div>
    </div>
  );
}

function SaveIndicator({ browser }: { browser: boolean }) {
  const s = saveState.value;
  const L = t().top;
  return (
    <button class={`save save-${s}`} onClick={() => void flush()} title={browser ? L.saveTitleBrowser : L.saveTitle}>
      {L.save[s]}
    </button>
  );
}

/** Phone: the save state only when a write failed (tap to try again); "saved" needs no room. */
function PhoneSaveAlert({ browser }: { browser: boolean }) {
  if (saveState.value !== 'error') return null;
  return (
    <div class="save-alert" role="alert">
      <SaveIndicator browser={browser} />
    </div>
  );
}

function Toast() {
  const t = toast.value;
  if (!t) return null;
  return (
    <div class={`toast toast-${t.kind}`} role="status" onClick={hideToast}>
      {t.text}
      {t.action && (
        <button
          class="toast-action"
          onClick={(e) => {
            e.stopPropagation();
            t.action!.run();
            hideToast();
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>
  );
}
