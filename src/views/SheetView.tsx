// Song view for sheet music (PDFs and photos): pages instead of a player, practice time by a
// manual timer.
// Two views: "music stand" (two pages side by side, turned together) and "scroll" (one long
// column). Zoom fits the page, fits the width or uses a fixed scale; larger pages scroll.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { displayTitle, isImageFile, isPhotoGroup, type PdfViewSettings } from '../lib/library';
import { openSheet, type SheetDoc } from '../lib/sheet';
import { files, library, pageFiles } from '../lib/store';
import { patchSong } from '../lib/actions';
import { PHONE, useMedia, usePracticeTimer, useShortcuts } from './hooks';
import { Drawer } from './Drawer';
import { DrawerTabs, NotesPane, Row, Toggle } from './song/PhoneDrawer';
import { StatusSelect, formatClock } from './common';
import { SheetMetronome } from './SheetMetronome';
import { PlanNudge } from './PlanNudge';
import { t } from '../lib/i18n';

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
  const file = files.value.get(path);
  const pageRefs = pageFiles.value.get(path) ?? (file ? [file] : []);
  const [doc, setDoc] = useState<SheetDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(song?.lastPage ?? 1);
  const [running, setRunning] = useState(false);
  const [showPanel, setShowPanel] = useState(true);
  const phone = useMedia(PHONE);
  const [more, setMore] = useState(false);
  const [tab, setTab] = useState<'metronome' | 'view' | 'notes'>('metronome');
  const [pageSize, setPageSize] = useState({ width: 595, height: 842 }); // page 1 at 100 %, in CSS px
  const timer = usePracticeTimer(path);
  const planSeconds = useMemo(() => () => timer.seconds, [timer]);
  const [, tick] = useState(0);
  const [bodyRef, body] = useSize<HTMLDivElement>();
  const view = normalizeView(song?.pdfView ?? DEFAULT_VIEW);
  const setView = (patch: Partial<PdfViewSettings>) =>
    patchSong(path, { pdfView: { ...view, ...patch } });

  // Load the document.
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let loaded: SheetDoc | null = null;
    openSheet(pageRefs, path)
      .then(async (d) => {
        if (cancelled) return d.destroy();
        loaded = d;
        setPageSize(await d.pageSize(1));
        setDoc(d);
        setPage((p) => Math.min(Math.max(1, p), d.numPages));
      })
      .catch((e) => setError(t().sheet.openError(isImageFile(path) || isPhotoGroup(path), (e as Error).message)));
    return () => {
      cancelled = true;
      loaded?.destroy();
    };
  }, [file, path, pageRefs.length]);

  // Practice timer: counts only while running. The clock is redrawn every second.
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [path]);

  useEffect(() => timer.setPlaying(running, 0), [running, timer]);

  // Remember the page as the "next spot".
  useEffect(() => {
    if (!doc) return;
    patchSong(path, { lastPage: page });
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
  useShortcuts({
    ArrowRight: () => go(step),
    PageDown: () => go(step),
    ArrowLeft: () => go(-step),
    PageUp: () => go(-step),
    ' ': () => setRunning((r) => !r),
    '+': () => zoomBy(1),
    '-': () => zoomBy(-1),
  });

  if (!song || !file) {
    return (
      <div class="page narrow">
        <h1>{t().sheet.notFound}</h1>
        <p>
          <code>{path}</code> {t().song.notInFolder} <a href="#/library">{t().song.backToLibrary}</a>
        </p>
      </div>
    );
  }

  const seconds = timer.seconds;
  const photo = isImageFile(path) || isPhotoGroup(path);
  const L = t().sheet;
  const shown = two && page + 1 <= pages ? L.pages(page, page + 1) : L.page(page);
  const zoomValue = typeof view.zoom === 'number' ? String(view.zoom) : view.zoom;
  const zoomOptions: [string, string][] = [
    ['page', L.fitPage],
    ['width', L.fitWidth],
    ...ZOOM_STEPS.map((z) => [String(z), `${Math.round(z * 100)} %`] as [string, string]),
  ];
  if (typeof view.zoom === 'number' && !ZOOM_STEPS.includes(view.zoom)) zoomOptions.push([zoomValue, `${Math.round(view.zoom * 100)} %`]);

  const timerButton = (
    <button class={`practice-timer ${running ? 'running' : ''}`} onClick={() => setRunning(!running)} title={t().song.keySpace}>
      <span class="timer-icon" aria-hidden="true">
        {running ? '❚❚' : '▶'}
      </span>
      {running ? L.pause : seconds ? L.resume : L.startPractice}
      <span class="timer-time">{formatClock(seconds)}</span>
    </button>
  );
  const pager = pages > 1 && (
    <div class="pager">
      <button class="icon" onClick={() => go(-step)} disabled={page <= 1} aria-label={L.prevPage} title={L.prevTitle}>
        ‹
      </button>
      <span>
        {shown} <span class="muted">/ {pages || '…'}</span>
      </span>
      <button class="icon" onClick={() => go(step)} disabled={page + step > pages} aria-label={L.nextPage} title={L.nextTitle}>
        ›
      </button>
    </div>
  );
  // Metronome and view settings: in the control bar on a computer, in the drawer's tabs on a phone.
  const cleanButton = photo && (
    <button class={view.clean ? 'active' : ''} aria-pressed={!!view.clean} onClick={() => setView({ clean: !view.clean })} title={L.cleanTitle}>
      {L.cleanUp}
    </button>
  );
  const modeSwitch = pages > 1 && (
    <div class="segmented" role="group" aria-label={L.view}>
      <button class={view.mode === 'stand' ? 'active' : ''} aria-pressed={view.mode === 'stand'} onClick={() => setView({ mode: 'stand' })} title={L.standTitle}>
        {L.stand}
      </button>
      <button class={view.mode === 'scroll' ? 'active' : ''} aria-pressed={view.mode === 'scroll'} onClick={() => setView({ mode: 'scroll' })} title={L.scrollTitle}>
        {L.scroll}
      </button>
    </div>
  );
  const zoomControl = (
      <div class="group zoom">
        <button class="icon" onClick={() => zoomBy(-1)} aria-label={L.zoomOut} title={L.zoomOutTitle}>
          −
        </button>
        <select
          value={zoomValue}
          aria-label={L.zoom}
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
        <button class="icon" onClick={() => zoomBy(1)} aria-label={L.zoomIn} title={L.zoomInTitle}>
          +
        </button>
      </div>
  );
  const settings = (
    <>
      <SheetMetronome path={path} onStart={() => setRunning(true)} />
      {cleanButton}
      {modeSwitch}
      {zoomControl}
    </>
  );
  const notesField = (
    <label class="notes-field">
      <span class="sr-only">{L.notes}</span>
      <textarea
        value={song.notes}
        placeholder={t().song.notesPlaceholder}
        onChange={(e) => patchSong(path, { notes: (e.target as HTMLTextAreaElement).value })}
      />
    </label>
  );

  return (
    <div class="song pdf-song">
      <PlanNudge path={path} seconds={planSeconds} />
      <div class="song-head">
        <a href="#/library" class="back" title={t().song.backToLibrary} aria-label={t().song.backToLibrary}>
          <span aria-hidden="true">←</span>
        </a>
        <div class="song-title">
          <h1>{displayTitle(path, song)}</h1>
          <span class="muted">{song.artist || (isPhotoGroup(path) ? L.kindPhotos : photo ? L.kindPhoto : L.kindPdf)}</span>
        </div>
        {!phone && <StatusSelect path={path} status={song.status} />}
        {!phone && (
          <button class={showPanel ? 'active' : ''} onClick={() => setShowPanel(!showPanel)} title={L.notesTitle}>
            {L.notes}
          </button>
        )}
      </div>

      {!phone && (
        <div class="controls pdf-controls">
          {timerButton}
          {pager}
          <div class="spacer" />
          {settings}
        </div>
      )}

      <div class="song-body">
        <div class={`pdf-area ${view.clean ? 'clean' : ''}`} ref={bodyRef}>
          {error && <div class="notice error">{error}</div>}
          {!doc && !error && <div class="overlay">{L.loading}</div>}
          {doc && view.mode === 'stand' && <Stand doc={doc} page={page} two={two} width={pageWidth} go={go} />}
          {doc && view.mode === 'scroll' && <Scroll doc={doc} page={page} width={pageWidth} setPage={setPage} />}
        </div>
        {showPanel && !phone && (
          <aside class="notes pdf-notes">
            <h2 class="small">{L.notes}</h2>
            {notesField}
            <div class="help muted small">{L.keys(pages > 1)}</div>
          </aside>
        )}
      </div>
      {phone && (
        <div class="phone-player" role="toolbar" aria-label={L.player}>
          {timerButton}
          {pager}
          <button class={`more ${more ? 'active' : ''}`} aria-expanded={more} onClick={() => setMore(!more)} aria-label={L.moreControls} title={L.moreControls}>
            <span aria-hidden="true">⋯</span>
          </button>
        </div>
      )}
      {/* Stays mounted while closed: a running metronome keeps going. */}
      {phone && (
        <Drawer label={L.moreControls} open={more} onClose={() => setMore(false)} class="song-drawer">
          <DrawerTabs
            tabs={[
              ['metronome', t().metronome.label],
              ['view', L.view],
              ['notes', L.notes],
            ]}
            tab={tab}
            setTab={setTab}
          />
          {/* The metronome stays mounted on the other tabs, so it keeps ticking. */}
          <div class="drawer-pane" role="tabpanel">
            <div hidden={tab !== 'metronome'}>
              <SheetMetronome path={path} onStart={() => setRunning(true)} rows />
            </div>
            {tab === 'view' && (
              <>
                {modeSwitch && <Row label={L.view}>{modeSwitch}</Row>}
                <Row label={L.zoom}>{zoomControl}</Row>
                {photo && (
                  <Row label={L.cleanUp}>
                    <Toggle on={!!view.clean} set={(v) => setView({ clean: v })} label={L.cleanUp} />
                  </Row>
                )}
              </>
            )}
            {tab === 'notes' && <NotesPane path={path} notes={notesField} />}
          </div>
        </Drawer>
      )}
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
      <canvas ref={ref} aria-label={t().sheet.page(page)} role="img" />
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
