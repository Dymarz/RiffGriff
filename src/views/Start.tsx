import { useEffect, useState } from 'preact/hooks';
import * as fsx from '../lib/fs';
import { openDirectory, route, type InfoPage } from '../lib/store';
import { Logo } from './Logo';
import { FolderIcon, ThemeSelect } from './Chrome';
import { InfoContent, InfoTabs } from './Info';

function useOpenFolder() {
  const [remembered, setRemembered] = useState<FileSystemDirectoryHandle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported = fsx.isSupported();

  useEffect(() => {
    if (supported) void fsx.rememberedDirectory().then((d) => setRemembered(d ?? null));
  }, []);

  async function run(getDir: () => Promise<FileSystemDirectoryHandle | null>) {
    setError(null);
    setBusy(true);
    try {
      const d = await getDir();
      if (d) {
        await openDirectory(d);
        if (route.value.name === 'info') location.hash = '#/today';
      }
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const reopen = () =>
    run(async () => {
      if (!remembered) return null;
      if (!(await fsx.ensurePermission(remembered))) throw new Error('Access to the folder was not granted.');
      return remembered;
    });
  const pick = () => run(fsx.pickDirectory);
  return { supported, remembered, busy, error, reopen, pick };
}

type Open = ReturnType<typeof useOpenFolder>;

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
  return (
    <div class="notice unsupported">
      <strong>Open it on your computer</strong>
      <p>
        Riff ’n’ Griff works with the tab folder on your computer, and only Chrome and Edge on a desktop let a web app
        open a folder. Firefox, Safari, phones and tablets can’t do that yet.
      </p>
      <p>
        Have a look around, then open <strong>{location.host}</strong> in Chrome or Edge.
      </p>
      <button onClick={() => void copy()}>{copied ? 'Link copied' : 'Copy link'}</button>
    </div>
  );
}

function OpenPanel({ open }: { open: Open }) {
  const { supported, remembered, busy, error, reopen, pick } = open;
  return (
    <div class="open-panel">
      {!supported ? (
        <Unsupported />
      ) : (
        <div class="start-actions">
          {remembered && (
            <button class="primary big" disabled={busy} onClick={reopen}>
              Open “{remembered.name}”
            </button>
          )}
          <button class={remembered ? 'big' : 'primary big'} disabled={busy} onClick={pick}>
            {remembered ? 'Choose another folder' : 'Choose your tab folder'}
          </button>
          <p class="hint">
            Pick the folder with your Guitar Pro files, PDFs and photos of sheet music; subfolders are included.
            Riff ’n’ Griff keeps tags, status and your practice log in a <code>library.json</code> inside that folder.{' '}
            <a href="#/guide">How to set it up</a>
          </p>
        </div>
      )}
      {busy && <p class="muted">Reading folder…</p>}
      {error && <div class="notice error">{error}</div>}
    </div>
  );
}

const TAGLINE = 'Your own tabs and sheet music, with a clear plan for learning them.';

function Hero({ size = 84 }: { size?: number }) {
  return (
    <div class="start-hero">
      <Logo size={size} />
      <h1 class="brand-name">Riff ’n’ Griff</h1>
      <p class="lead">{TAGLINE}</p>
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

  if (phone) {
    return (
      <div class="start start-phone">
        <header class="phone-head">
          <Logo size={44} />
          <div>
            <h1 class="brand-name">Riff ’n’ Griff</h1>
            <p class="lead">{TAGLINE}</p>
          </div>
        </header>
        <OpenPanel open={open} />
        <InfoTabs page={page} />
        <InfoContent page={page} />
        <div class="start-side-foot">
          <ThemeSelect />
        </div>
      </div>
    );
  }

  // Side panel with the open button, always at hand; it collapses to a rail on narrow screens.
  return (
    <div class={`start ${side.open ? 'side-open' : 'side-closed'} ${side.overlay ? 'side-overlay' : ''}`}>
      <aside class="start-side" aria-label="Open your folder">
        {side.open ? (
          <>
            <button class="icon side-toggle" title="Collapse" aria-label="Collapse panel" onClick={() => side.setOpen(false)}>
              «
            </button>
            <Hero />
            <OpenPanel open={open} />
            <div class="start-side-foot">
              <ThemeSelect />
            </div>
          </>
        ) : (
          <div class="side-rail">
            <button class="icon rail-logo" title="Show panel" aria-label="Show panel" onClick={() => side.setOpen(true)}>
              <Logo size={30} />
            </button>
            {open.supported && (
              <button
                class="primary rail-open"
                title={open.remembered ? `Open “${open.remembered.name}”` : 'Choose your tab folder'}
                aria-label="Open folder"
                disabled={open.busy}
                onClick={open.remembered ? open.reopen : open.pick}
              >
                <FolderIcon />
              </button>
            )}
            <button class="icon side-toggle" title="Show panel" aria-label="Show panel" onClick={() => side.setOpen(true)}>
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
            <span class="muted">{TAGLINE}</span>
          </div>
        )}
        <InfoTabs page={page} />
        <InfoContent page={page} />
      </div>
    </div>
  );
}
