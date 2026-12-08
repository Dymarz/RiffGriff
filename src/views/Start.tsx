import { useEffect, useState } from 'preact/hooks';
import { canOpenFolder, ensurePermission, pickFolderHandle, rememberedFolderHandle } from '../lib/sources/handle';
import { canReadFolder, chooseFolderFiles, rememberedBrowserFolder } from '../lib/sources/browser';
import { openFolderHandle, openPickedFolder } from '../lib/store';
import { route, type InfoPage } from '../lib/router';
import { Logo } from './Logo';
import { FolderIcon, LangSelect, ThemeSelect } from './Chrome';
import { t } from '../lib/i18n';
import { InfoContent, InfoTabs } from './Info';

function useOpenFolder() {
  /** Chrome, Edge: the folder handle from last time. Firefox: only the folder's name. */
  const [remembered, setRemembered] = useState<FileSystemDirectoryHandle | string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const writable = canOpenFolder();
  const supported = writable || canReadFolder();

  useEffect(() => {
    if (writable) void rememberedFolderHandle().then((d) => setRemembered(d ?? null));
    else if (supported) void rememberedBrowserFolder().then((n) => setRemembered(n ?? null));
  }, []);

  async function run(open: () => Promise<boolean>) {
    setError(null);
    setBusy(true);
    try {
      if ((await open()) && route.value.name === 'info') location.hash = '#/today';
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const openHandle = async (d: FileSystemDirectoryHandle | null) => {
    if (!d) return false;
    await openFolderHandle(d);
    return true;
  };
  // Firefox: there is no handle to reopen, both buttons open the folder dialog.
  const pickFiles = async () =>
    chooseFolderFiles((picked) =>
      run(async () => {
        await openPickedFolder(picked);
        return true;
      }),
    );
  const reopen = writable
    ? () =>
        run(async () => {
          if (!remembered || typeof remembered === 'string') return false;
          if (!(await ensurePermission(remembered))) throw new Error(t().start.accessDenied);
          return openHandle(remembered);
        })
    : pickFiles;
  const pick = writable ? () => run(async () => openHandle(await pickFolderHandle())) : pickFiles;
  const rememberedName = typeof remembered === 'string' ? remembered : remembered?.name;
  return { supported, writable, rememberedName, busy, error, reopen, pick };
}

type Open = ReturnType<typeof useOpenFolder>;

/** Label of the one open button when the side panel is collapsed. */
function railLabel(open: Open): string {
  const L = t().start;
  if (!open.rememberedName) return L.choose;
  return open.writable ? L.openNamed(open.rememberedName) : L.chooseAgain(open.rememberedName);
}

/** Shown instead of the open buttons where the File System Access API is missing. */
function Unsupported() {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      /* clipboard blocked: the address is shown as text anyway */
    }
  };
  const L = t().start;
  return (
    <div class="notice unsupported">
      <strong>{L.unsupportedTitle}</strong>
      <p>{L.unsupportedText}</p>
      <p>{L.unsupportedOpen(location.host)}</p>
      <button onClick={() => void copy()}>{copied ? L.copied : L.copyLink}</button>
    </div>
  );
}

function OpenPanel({ open }: { open: Open }) {
  const { supported, writable, rememberedName: remembered, busy, error, reopen, pick } = open;
  const L = t().start;
  return (
    <div class="open-panel">
      {!supported ? (
        <Unsupported />
      ) : (
        <div class="start-actions">
          {remembered && writable && (
            <button class="primary big" disabled={busy} onClick={reopen}>
              {L.openNamed(remembered)}
            </button>
          )}
          {/* Firefox can't reopen a folder by itself: one button, the dialog picks it again. */}
          <button class={remembered && writable ? 'big' : 'primary big'} disabled={busy} onClick={pick}>
            {!remembered ? L.choose : writable ? L.chooseAnother : L.chooseAgain(remembered)}
          </button>
          <p class="hint">
            {writable ? L.hint : L.hintBrowser} <a href="#/guide">{L.howTo}</a>
          </p>
          {!writable && <p class="hint">{L.uploadNote}</p>}
        </div>
      )}
      {busy && <p class="muted">{L.reading}</p>}
      {error && (
        <div class="notice error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

function Hero({ size = 84 }: { size?: number }) {
  return (
    <div class="start-hero">
      <Logo size={size} />
      <h1 class="brand-name">Riff ’n’ Griff</h1>
      <p class="lead">{t().start.tagline}</p>
    </div>
  );
}

/** Below this width the side panel starts collapsed and opens over the content. */
const WIDE = '(min-width: 1200px)';
/** Below this width there is no side panel at all: header, open panel and pages in one column. */
const PHONE = '(max-width: 700px)';

function useMedia(query: string): boolean {
  const media = window.matchMedia(query);
  const [matches, setMatches] = useState(media.matches);
  useEffect(() => {
    const onChange = () => setMatches(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

function useSidePanel() {
  const media = window.matchMedia(WIDE);
  const [open, setOpen] = useState(media.matches);
  useEffect(() => {
    const onChange = () => setOpen(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return { open, setOpen, overlay: !media.matches };
}

export function Start() {
  const open = useOpenFolder();
  const r = route.value;
  const page: InfoPage = r.name === 'info' ? r.page : 'why';
  useEffect(() => window.scrollTo(0, 0), [page]);
  const side = useSidePanel();
  const phone = useMedia(PHONE);
  const L = t().start;

  if (phone) {
    return (
      <div class="start start-phone">
        <header class="phone-head">
          <Logo size={44} />
          <div>
            <h1 class="brand-name">Riff ’n’ Griff</h1>
            <p class="lead">{L.tagline}</p>
          </div>
        </header>
        <OpenPanel open={open} />
        <InfoTabs page={page} />
        <InfoContent page={page} />
        <div class="start-side-foot">
          <LangSelect long />
          <ThemeSelect />
        </div>
      </div>
    );
  }

  // Side panel with the open button, always at hand; it collapses to a rail on narrow screens.
  return (
    <div class={`start ${side.open ? 'side-open' : 'side-closed'} ${side.overlay ? 'side-overlay' : ''}`}>
      <aside class="start-side" aria-label={L.sideLabel}>
        {side.open ? (
          <>
            <button class="icon side-toggle" title={L.collapse} aria-label={L.collapsePanel} onClick={() => side.setOpen(false)}>
              «
            </button>
            <Hero />
            <OpenPanel open={open} />
            <div class="start-side-foot">
              <LangSelect long />
              <ThemeSelect />
            </div>
          </>
        ) : (
          <div class="side-rail">
            <button class="icon rail-logo" title={L.showPanel} aria-label={L.showPanel} onClick={() => side.setOpen(true)}>
              <Logo size={30} />
            </button>
            {open.supported && (
              <button
                class="primary rail-open"
                title={railLabel(open)}
                aria-label={L.openFolder}
                disabled={open.busy}
                onClick={open.rememberedName && open.writable ? open.reopen : open.pick}
              >
                <FolderIcon />
              </button>
            )}
            <button class="icon side-toggle" title={L.showPanel} aria-label={L.showPanel} onClick={() => side.setOpen(true)}>
              »
            </button>
          </div>
        )}
      </aside>
      {side.open && side.overlay && <div class="side-scrim" onClick={() => side.setOpen(false)} />}
      <div class="start-main">
        {!side.open && (
          <div class="start-main-brand">
            <span class="brand-name">Riff ’n’ Griff</span>
            <span class="muted">{L.tagline}</span>
            {open.supported && (
              <button class="primary start-main-open" disabled={open.busy} onClick={open.rememberedName && open.writable ? open.reopen : open.pick}>
                <FolderIcon />
                {railLabel(open)}
              </button>
            )}
          </div>
        )}
        <InfoTabs page={page} />
        <InfoContent page={page} />
      </div>
    </div>
  );
}
