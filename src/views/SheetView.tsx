// Song view for sheet music (PDFs and photos): pages instead of a player, practice time by a
// manual timer.
// Two views: "music stand" (two pages side by side, turned together) and "scroll" (one long
// column). Zoom fits the page, fits the width or uses a fixed scale; larger pages scroll.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { displayTitle, isImageFile, isPhotoGroup, updateSong, upsertSession, type PdfViewSettings } from '../lib/library';
import { openSheet, type SheetDoc } from '../lib/sheet';
import { PracticeTimer } from '../lib/practice';
import { files, flush, library, mutate, pageFiles } from '../lib/store';
import { StatusSelect, formatClock } from './common';
import { SheetMetronome } from './SheetMetronome';
import { PlanNudge } from './PlanNudge';

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const STAND_GAP = 16;

const DEFAULT_VIEW: PdfViewSettings = { mode: 'stand', zoom: 'page' };

function normalizeView(v: unknown): PdfViewSettings {
  const o = (v ?? {}) as Partial<PdfViewSettings>;
  const mode = o.mode === 'scroll' ? 'scroll' : 'stand';
  const zoom =
    o.zoom === 'page' || o.zoom === 'width' ? o.zoom : typeof o.zoom === 'number' && o.zoom >= 0.25 && o.zoom <= 4 ? o.zoom : mode === 'scroll' ? 'width' : 'page';
  return { mode, zoom, ...(o.clean ? { clean: true } : {}) };
}

export function SheetView({ path }: { path: string }) {
  const song = library.value.songs[path];
  const handle = files.value.get(path);
  const handles = pageFiles.value.get(path) ?? (handle ? [handle] : []);
  const [doc, setDoc] = useState<SheetDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(song?.lastPage ?? 1);
  const [running, setRunning] = useState(false);
  const [showPanel, setShowPanel] = useState(true);
  const [pageSize, setPageSize] = useState({ width: 595, height: 842 }); // page 1 at 100 %, in CSS px
  const timerRef = useRef<PracticeTimer | null>(null);
  const planSeconds = useMemo(() => () => timerRef.current?.seconds ?? 0, []);
  const [, tick] = useState(0);
  const [bodyRef, body] = useSize<HTMLDivElement>();
  const view = normalizeView(song?.pdfView ?? DEFAULT_VIEW);
  const setView = (patch: Partial<PdfViewSettings>) =>
    mutate((lib) => (lib.songs[path] ? updateSong(lib, path, { pdfView: { ...view, ...patch } }) : lib));

  // Load the document.
  useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    let loaded: SheetDoc | null = null;
    openSheet(handles, path)
      .then(async (d) => {
        if (cancelled) return d.destroy();
        loaded = d;
        setPageSize(await d.pageSize(1));
        setDoc(d);
        setPage((p) => Math.min(Math.max(1, p), d.numPages));
      })
      .catch((e) => setError(`Could not open ${isImageFile(path) || isPhotoGroup(path) ? 'the photos' : 'the PDF'}: ${(e as Error).message}`));
    return () => {
      cancelled = true;
      loaded?.destroy();
    };
  }, [handle, path, handles.length]);

  // Practice timer: counts only while running; a session is saved when leaving.
  useEffect(() => {
    const timer = new PracticeTimer(path);
    timerRef.current = timer;
    const save = () => {
      const s = timer.session();
      if (s) {
        mutate((lib) => upsertSession(lib, s));
        void flush();
      }
    };
    const onHidden = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', save);
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => {
      timer.setPlaying(false, 0);
      save();
      clearInterval(id);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', save);
    };
  }, [path]);

  useEffect(() => timerRef.current?.setPlaying(running, 0), [running]);

  // Remember the page as the "next spot".
  useEffect(() => {
    if (!doc) return;
    mutate((lib) => (lib.songs[path] && lib.songs[path].lastPage !== page ? updateSong(lib, path, { lastPage: page }) : lib));
  }, [page, doc, path]);

  const pages = doc?.numPages ?? 0;
  // Two pages side by side when the window is wide enough for it.
  const two = view.mode === 'stand' && pages > 1 && body.width > body.height * 1.1;
  const step = two ? 2 : 1;
  const pageWidth = fitWidth(view, body, pageSize, two);
  const scale = pageWidth / pageSize.width;
  const go = (delta: number) => setPage((p) => clampPage(p + delta, pages, two));

  const zoomBy = (dir: 1 | -1) => {
    const next = dir > 0 ? ZOOM_STEPS.find((z) => z > scale + 0.01) : [...ZOOM_STEPS].reverse().find((z) => z < scale - 0.01);
    if (next) setView({ zoom: next });
  };

  // Keys: arrows / PageUp / PageDown turn pages (foot pedals send these), Space starts/pauses
  // the timer, + / − zoom.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(step);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-step);
      else if (e.key === ' ') setRunning((r) => !r);
      else if (e.key === '+') zoomBy(1);
      else if (e.key === '-') zoomBy(-1);
      else return;
      e.preventDefault();
      if (t instanceof HTMLButtonElement) t.blur();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!song || !handle) {
    return (
      <div class="page narrow">
        <h1>Sheet music not found</h1>
        <p>
          <code>{path}</code> is not in the folder (anymore). <a href="#/library">Back to the library</a>
        </p>
      </div>
    );
  }

  const seconds = timerRef.current?.seconds ?? 0;
  const photo = isImageFile(path) || isPhotoGroup(path);
  const shown = two && page + 1 <= pages ? `Pages ${page}–${page + 1}` : `Page ${page}`;
  const zoomValue = typeof view.zoom === 'number' ? String(view.zoom) : view.zoom;
  const zoomOptions: [string, string][] = [
    ['page', 'Fit page'],
    ['width', 'Fit width'],
    ...ZOOM_STEPS.map((z) => [String(z), `${Math.round(z * 100)} %`] as [string, string]),
  ];
  if (typeof view.zoom === 'number' && !ZOOM_STEPS.includes(view.zoom)) zoomOptions.push([zoomValue, `${Math.round(view.zoom * 100)} %`]);

  return (
    <div class="song pdf-song">
      <PlanNudge path={path} seconds={planSeconds} />
      <div class="song-head">
        <a href="#/library" class="back" title="Back to the library">
          ←
        </a>
        <div class="song-title">
          <h1>{displayTitle(path, song)}</h1>
          <span class="muted">{song.artist || (isPhotoGroup(path) ? 'Sheet music (photos)' : photo ? 'Sheet music (photo)' : 'Sheet music (PDF)')}</span>
        </div>
        <StatusSelect path={path} status={song.status} />
        <button class={showPanel ? 'active' : ''} onClick={() => setShowPanel(!showPanel)} title="Show or hide the notes">
          Notes
        </button>
      </div>

      <div class="controls pdf-controls">
        <button class={`practice-timer ${running ? 'running' : ''}`} onClick={() => setRunning(!running)} title="Space">
          <span class="timer-icon" aria-hidden="true">
            {running ? '❚❚' : '▶'}
          </span>
          {running ? 'Pause' : seconds ? 'Resume' : 'Start practice'}
          <span class="timer-time">{formatClock(seconds)}</span>
        </button>
        {pages > 1 && (
        <div class="pager">
          <button class="icon" onClick={() => go(-step)} disabled={page <= 1} aria-label="Previous page" title="← or Page Up">
            ‹
          </button>
          <span>
            {shown} <span class="muted">/ {pages || '…'}</span>
          </span>
          <button class="icon" onClick={() => go(step)} disabled={page + step > pages} aria-label="Next page" title="→ or Page Down">
            ›
          </button>
        </div>
        )}
        <SheetMetronome path={path} onStart={() => setRunning(true)} />
        <div class="spacer" />
        {photo && (
          <button
            class={view.clean ? 'active' : ''}
            aria-pressed={!!view.clean}
            onClick={() => setView({ clean: !view.clean })}
            title="Greyscale with more contrast, so the paper turns white"
          >
            Clean up
          </button>
        )}
        {pages > 1 && (
        <div class="segmented" role="group" aria-label="View">
          <button class={view.mode === 'stand' ? 'active' : ''} aria-pressed={view.mode === 'stand'} onClick={() => setView({ mode: 'stand' })} title="Pages side by side, turned together">
            Music stand
          </button>
          <button class={view.mode === 'scroll' ? 'active' : ''} aria-pressed={view.mode === 'scroll'} onClick={() => setView({ mode: 'scroll' })} title="All pages in one column">
            Scroll
          </button>
        </div>
        )}
        <div class="group zoom">
          <button class="icon" onClick={() => zoomBy(-1)} aria-label="Zoom out" title="Zoom out (−)">
            −
          </button>
          <select
            value={zoomValue}
            aria-label="Zoom"
            onChange={(e) => {
              const v = (e.target as HTMLSelectElement).value;
              setView({ zoom: v === 'page' || v === 'width' ? v : Number(v) });
            }}
          >
            {zoomOptions.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
          <button class="icon" onClick={() => zoomBy(1)} aria-label="Zoom in" title="Zoom in (+)">
            +
          </button>
        </div>
      </div>

      <div class="song-body">
        <div class={`pdf-area ${view.clean ? 'clean' : ''}`} ref={bodyRef}>
          {error && <div class="notice error">{error}</div>}
          {!doc && !error && <div class="overlay">Loading…</div>}
          {doc && view.mode === 'stand' && <Stand doc={doc} page={page} two={two} width={pageWidth} go={go} />}
          {doc && view.mode === 'scroll' && <Scroll doc={doc} page={page} width={pageWidth} setPage={setPage} />}
        </div>
        {showPanel && (
          <aside class="notes pdf-notes">
            <h2 class="small">Notes</h2>
            <label class="notes-field">
              <span class="sr-only">Notes</span>
              <textarea
                value={song.notes}
                placeholder="Fingerings, tricky spots, goals…"
                onChange={(e) => mutate((lib) => updateSong(lib, path, { notes: (e.target as HTMLTextAreaElement).value }))}
              />
            </label>
            <div class="help muted small">
              <b>Keys:</b> {pages > 1 && '← → or Page Up/Down turn pages · '}Space starts/pauses the timer · M metronome · +/− zoom
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

/** Width of one page in CSS px for the view settings and the available area. */
function fitWidth(
  view: PdfViewSettings,
  area: { width: number; height: number },
  page: { width: number; height: number },
  two: boolean,
): number {
  const padX = 32;
  const padY = 24;
  const n = two ? 2 : 1;
  const byWidth = (area.width - padX - STAND_GAP * (n - 1)) / n;
  const byHeight = ((area.height - padY) * page.width) / page.height;
  let w: number;
  if (view.zoom === 'width') w = byWidth;
  else if (view.zoom === 'page') w = Math.min(byWidth, byHeight);
  else w = page.width * view.zoom;
  return Math.max(0, Math.floor(w));
}

function clampPage(p: number, pages: number, two: boolean): number {
  const last = two ? Math.max(1, pages - 1) : Math.max(1, pages);
  return Math.min(Math.max(1, p), last);
}

/** Size of an element, kept up to date. */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

function PdfPage({ doc, page, width, onClick }: { doc: SheetDoc; page: number; width: number; onClick?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || width < 10) return;
    return doc.render(page, ref.current, width);
  }, [doc, page, width]);
  return (
    <div class="pdf-page" style={{ width: `${width}px` }} onClick={onClick} data-page={page}>
      <canvas ref={ref} aria-label={`Page ${page}`} role="img" />
    </div>
  );
}

/** Music stand: one or two pages; larger than the area, they scroll. A click on a page turns. */
function Stand({ doc, page, two, width, go }: { doc: SheetDoc; page: number; two: boolean; width: number; go: (d: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const step = two ? 2 : 1;
  useEffect(() => ref.current?.scrollTo({ top: 0 }), [page]); // a turned page starts at the top
  return (
    <div class="pdf-stand" ref={ref}>
      <div class="pdf-spread">
        <PdfPage doc={doc} page={page} width={width} onClick={() => go(-step)} />
        {two && page + 1 <= doc.numPages && <PdfPage doc={doc} page={page + 1} width={width} onClick={() => go(step)} />}
      </div>
    </div>
  );
}

/** All pages in one column. The page counter follows the scroll position. */
function Scroll({ doc, page, width, setPage }: { doc: SheetDoc; page: number; width: number; setPage: (p: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const fromScroll = useRef(false);
  const pages = Array.from({ length: doc.numPages }, (_, i) => i + 1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      const mid = el.scrollTop + el.clientHeight / 3;
      const nodes = [...el.querySelectorAll<HTMLElement>('.pdf-page')];
      const hit = nodes.findLast((n) => n.offsetTop <= mid) ?? nodes[0];
      const p = Number(hit?.dataset.page ?? 1);
      if (p !== page) {
        fromScroll.current = true;
        setPage(p);
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [page, setPage]);
  // Jump to the page when it was changed by keys or buttons (not by scrolling).
  useEffect(() => {
    if (fromScroll.current) return void (fromScroll.current = false);
    const box = ref.current;
    const el = box?.querySelector<HTMLElement>(`.pdf-page[data-page="${page}"]`);
    if (box && el) box.scrollTo({ top: el.offsetTop - 16 });
  }, [page, width]);
  return (
    <div class="pdf-scroll" ref={ref}>
      {pages.map((p) => (
        <PdfPage key={p} doc={doc} page={p} width={width} />
      ))}
    </div>
  );
}
