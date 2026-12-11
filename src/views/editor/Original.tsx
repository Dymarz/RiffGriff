// The original beside the notation editor: a photo, photo folder or PDF from the library (remembered per song, with
// page and zoom), or a file from the computer for this visit only. Larger than the pane, it is dragged to pan;
// Ctrl + wheel zooms, PageUp/PageDown turn pages.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { displayTitle, fileTypeLabel, type LibraryKey, type OriginalRef } from '../../lib/library';
import { originalCandidates } from '../../lib/original';
import { openSheet, type SheetDoc } from '../../lib/sheet';
import type { FileRef } from '../../lib/sources/folder';
import { files, library, pageFiles } from '../../lib/store';
import { patchSong } from '../../lib/actions';
import { t } from '../../lib/i18n';
import { useSize } from '../hooks';

const WIDTH_KEY = 'riffgriff.editOriginalWidth';
const MIN_WIDTH = 240;
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];

/** A file picked from the computer: shown, never stored. */
interface LocalOriginal {
  name: string;
  file: FileRef;
}

export function OriginalPane({ path, onClose }: { path: LibraryKey; onClose: () => void }) {
  const L = t().editor.original;
  const saved = library.value.songs[path]?.original;
  const savedOk = saved && files.value.has(saved.path) ? saved : null;
  const [local, setLocal] = useState<LocalOriginal | null>(null);
  const [picking, setPicking] = useState(!savedOk);
  const [width, setWidth] = useState(() => Number(localStorage.getItem(WIDTH_KEY)) || Math.round(window.innerWidth * 0.38));

  // Drag the edge to resize; the width is kept per device.
  const startResize = (e: PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX;
    const w0 = width;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => setWidth(clampWidth(w0 + m.clientX - x0));
    const up = (u: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      localStorage.setItem(WIDTH_KEY, String(clampWidth(w0 + u.clientX - x0)));
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  };

  const pick = (k: LibraryKey) => {
    setLocal(null);
    patchSong(path, { original: { path: k } });
    setPicking(false);
  };
  const pickLocal = (f: File) => {
    setLocal({ name: f.name, file: { name: f.name, getFile: async () => f } });
    setPicking(false);
  };

  return (
    <section class="edit-original" style={{ width: `${clampWidth(width)}px` }} aria-label={L.title}>
      {picking || (!local && !savedOk) ? (
        <Picker path={path} current={savedOk?.path} onPick={pick} onLocal={pickLocal} onCancel={savedOk || local ? () => setPicking(false) : onClose} />
      ) : local ? (
        <Viewer key={`local:${local.name}`} title={local.name} refs={[local.file]} kindPath={local.name} view={{ path: local.name }} onView={() => {}} onChange={() => setPicking(true)} onClose={onClose} />
      ) : (
        <Viewer
          key={savedOk!.path}
          title={displayTitle(savedOk!.path, library.value.songs[savedOk!.path])}
          refs={pageFiles.value.get(savedOk!.path) ?? [files.value.get(savedOk!.path)!]}
          kindPath={savedOk!.path}
          view={savedOk!}
          onView={(v) => patchSong(path, { original: { ...savedOk!, ...v } })}
          onChange={() => setPicking(true)}
          onClose={onClose}
        />
      )}
      <div class="edit-original-edge" role="separator" aria-orientation="vertical" title={L.resize} onPointerDown={startResize} />
    </section>
  );
}

function clampWidth(w: number) {
  return Math.round(Math.max(MIN_WIDTH, Math.min(w, window.innerWidth * 0.6)));
}

function Picker({ path, current, onPick, onLocal, onCancel }: {
  path: LibraryKey;
  current?: LibraryKey;
  onPick: (k: LibraryKey) => void;
  onLocal: (f: File) => void;
  onCancel: () => void;
}) {
  const L = t().editor.original;
  const [query, setQuery] = useState('');
  const all = useMemo(() => originalCandidates(path, files.value.keys(), library.value), [path, files.value]);
  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((k) => `${displayTitle(k, library.value.songs[k])} ${k}`.toLowerCase().includes(q)) : all;
  const input = useRef<HTMLInputElement>(null);
  return (
    <div class="edit-original-pick">
      <div class="edit-original-bar">
        <strong>{L.pickTitle}</strong>
        <button class="link" onClick={onCancel}>{L.cancel}</button>
      </div>
      <p class="muted small">{L.pickHint}</p>
      {all.length > 0 && (
        <input type="search" placeholder={L.search} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} aria-label={L.search} />
      )}
      <ul class="edit-original-list">
        {shown.map((k) => (
          <li key={k}>
            <button class={k === current ? 'active' : ''} onClick={() => onPick(k)}>
              <span>{displayTitle(k, library.value.songs[k])}</span>
              <span class="muted small">
                {fileTypeLabel(k)} · {k.replace(/\/$/, '')}
              </span>
            </button>
          </li>
        ))}
        {all.length === 0 && <li class="muted small">{L.none}</li>}
      </ul>
      <button onClick={() => input.current?.click()}>{L.fromComputer}</button>
      <p class="muted small">{L.fromComputerHint}</p>
      <input
        ref={input}
        type="file"
        accept="image/*,.pdf,application/pdf"
        hidden
        onChange={(e) => {
          const f = (e.target as HTMLInputElement).files?.[0];
          if (f) onLocal(f);
        }}
      />
    </div>
  );
}

function Viewer({ title, refs, kindPath, view, onView, onChange, onClose }: {
  title: string;
  refs: FileRef[];
  /** A path or file name, to tell a PDF from photos. */
  kindPath: string;
  view: OriginalRef;
  onView: (v: Partial<OriginalRef>) => void;
  onChange: () => void;
  onClose: () => void;
}) {
  const L = t().editor.original;
  const [doc, setDoc] = useState<SheetDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(view.page ?? 1);
  const [zoom, setZoom] = useState(view.zoom ?? 1);
  const [scrollRef, size] = useSize<HTMLDivElement>();

  useEffect(() => {
    let cancelled = false;
    let loaded: SheetDoc | null = null;
    openSheet(refs, kindPath)
      .then((d) => {
        if (cancelled) return d.destroy();
        loaded = d;
        setDoc(d);
        setPage((p) => Math.min(Math.max(1, p), d.numPages));
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      cancelled = true;
      loaded?.destroy();
    };
  }, [refs.length, kindPath]);

  const pages = doc?.numPages ?? 0;
  const go = (d: number) => {
    const p = Math.min(Math.max(1, page + d), pages);
    if (p === page) return;
    setPage(p);
    onView({ page: p });
    scrollRef.current?.scrollTo({ top: 0 });
  };
  const zoomTo = (z: number) => {
    // Keep the spot in the middle of the pane where it is.
    const el = scrollRef.current;
    const f = z / zoom;
    setZoom(z);
    onView({ zoom: z });
    if (el) {
      const cx = el.scrollLeft + el.clientWidth / 2;
      const cy = el.scrollTop + el.clientHeight / 2;
      requestAnimationFrame(() => el.scrollTo({ left: cx * f - el.clientWidth / 2, top: cy * f - el.clientHeight / 2 }));
    }
  };
  const zoomBy = (dir: 1 | -1) => {
    const next = dir > 0 ? ZOOMS.find((z) => z > zoom + 0.01) : [...ZOOMS].reverse().find((z) => z < zoom - 0.01);
    if (next) zoomTo(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'PageDown' && e.key !== 'PageUp') return;
      e.preventDefault();
      go(e.key === 'PageDown' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Drag to pan; Ctrl + wheel zooms.
  const pan = (e: PointerEvent) => {
    const el = scrollRef.current;
    if (!el || e.button !== 0) return;
    const start = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
    el.setPointerCapture(e.pointerId);
    el.classList.add('panning');
    const move = (m: PointerEvent) => el.scrollTo({ left: start.left - (m.clientX - start.x), top: start.top - (m.clientY - start.y) });
    const up = () => {
      el.classList.remove('panning');
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  };
  const wheel = (e: WheelEvent) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 1 : -1);
  };

  return (
    <>
      <div class="edit-original-bar">
        <button class="link edit-original-name" onClick={onChange} title={L.change}>
          {title}
        </button>
        {pages > 1 && (
          <span class="edit-original-pages">
            <button onClick={() => go(-1)} disabled={page <= 1} aria-label={L.prevPage} title={L.prevPage}>‹</button>
            <span class="muted small">{L.page(page, pages)}</span>
            <button onClick={() => go(1)} disabled={page >= pages} aria-label={L.nextPage} title={L.nextPage}>›</button>
          </span>
        )}
        <span class="edit-original-pages">
          <button onClick={() => zoomBy(-1)} aria-label={L.zoomOut} title={L.zoomOut}>−</button>
          <button class="small" onClick={() => zoomTo(1)} title={L.fitWidth}>{Math.round(zoom * 100)} %</button>
          <button onClick={() => zoomBy(1)} aria-label={L.zoomIn} title={L.zoomIn}>+</button>
        </span>
        <button class="link" onClick={onClose} aria-label={L.close} title={L.close}>✕</button>
      </div>
      <div class="edit-original-scroll" ref={scrollRef} onPointerDown={pan} onWheel={wheel}>
        {error && <p class="notice error">{L.error(error)}</p>}
        {!doc && !error && <p class="muted small">{t().editor.loading}</p>}
        {doc && <Page doc={doc} page={page} width={Math.max(0, size.width - 2) * zoom} />}
      </div>
    </>
  );
}

function Page({ doc, page, width }: { doc: SheetDoc; page: number; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || width < 10) return;
    return doc.render(page, ref.current, width);
  }, [doc, page, width]);
  return <canvas ref={ref} role="img" aria-label={t().sheet.page(page)} />;
}
