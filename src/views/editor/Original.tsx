// The original beside the notation editor: one or more photos and PDFs, shown as one run of pages. Either from the
// library (remembered per song in library.json, with page and zoom) or from anywhere on the computer (Chrome/Edge
// remember those per device, lib/originalfiles.ts; other browsers show them for the visit only). Larger than the
// pane, a page is dragged to pan; Ctrl + wheel zooms, PageUp/PageDown turn pages.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { displayTitle, fileTypeLabel, type LibraryKey, type OriginalRef } from '../../lib/library';
import {
  filesIn, originalCandidates, originalPaths, pagePart, photoTree, togglePart, togglePartsOf, type PhotoFolder,
} from '../../lib/original';
import { openSheet, type SheetDoc } from '../../lib/sheet';
import type { FileRef } from '../../lib/sources/folder';
import { files, folder, hiddenFiles, library, loadHiddenFiles, pageFiles } from '../../lib/store';
import {
  accessState, canRememberFiles, forgetLocalOriginal, loadLocalOriginal, pickOriginalFiles, requestAccess, saveLocalOriginal,
  type LocalOriginal,
} from '../../lib/originalfiles';
import { patchSong } from '../../lib/actions';
import { t } from '../../lib/i18n';
import { useSize } from '../hooks';

const WIDTH_KEY = 'riffgriff.editOriginalWidth';
/** "Brighten" (greyscale, more contrast: the paper turns white), per device: usually all photos are alike. */
const CLEAN_KEY = 'riffgriff.editOriginalClean';
const MIN_WIDTH = 240;
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];

/** One photo, PDF or photo folder of the original. `kind` is a path or file name (tells a PDF from photos). */
interface Part {
  id: string;
  title: string;
  refs: FileRef[];
  kind: string;
}

const libraryPart = (k: LibraryKey): Part => ({
  id: k,
  title: displayTitle(k, library.value.songs[k]),
  // A library entry, or a photo/PDF in a hidden folder.
  refs: pageFiles.value.get(k) ?? [(files.value.get(k) ?? hiddenFiles.value?.get(k))!],
  kind: k,
});

const handlePart = (h: FileSystemFileHandle, i: number): Part => ({ id: `file:${i}:${h.name}`, title: h.name, refs: [h], kind: h.name });

export function OriginalPane({ path, onClose }: { path: LibraryKey; onClose: () => void }) {
  const L = t().editor.original;
  const f = folder.value;
  const saved = library.value.songs[path]?.original;
  const hidden = hiddenFiles.value;
  const paths = originalPaths(saved, (k) => files.value.has(k) || !!hidden?.has(k));
  // Files from the computer remembered on this device: undefined while loading, null if none.
  const [remembered, setRemembered] = useState<LocalOriginal | null | undefined>(undefined);
  const [access, setAccess] = useState<'granted' | 'prompt'>('granted');
  // Files from the computer in browsers that can't remember them: this visit only.
  const [visit, setVisit] = useState<Part[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [width, setWidth] = useState(() => Number(localStorage.getItem(WIDTH_KEY)) || Math.round(window.innerWidth * 0.38));

  useEffect(() => void loadHiddenFiles(), [f]);
  useEffect(() => {
    if (!f || !canRememberFiles()) return setRemembered(null);
    let live = true;
    loadLocalOriginal(f, path)
      .then(async (o) => {
        if (!live) return;
        if (o?.handles?.length) setAccess(await accessState(o.handles));
        setRemembered(o?.handles?.length ? o : null);
      })
      .catch(() => live && setRemembered(null));
    return () => {
      live = false;
    };
  }, [f, path]);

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

  /** Photos/PDFs of the library: stored in library.json; files remembered from the computer are let go. */
  const pick = (list: LibraryKey[]) => {
    setVisit(null);
    if (f && remembered) void forgetLocalOriginal(f, path);
    setRemembered(null);
    // The same parts keep page and zoom; other ones start at page 1.
    const same = list.join('\n') === paths.join('\n');
    patchSong(path, { original: same && saved ? { ...saved, paths: list } : { paths: list, ...(saved?.zoom ? { zoom: saved.zoom } : {}) } });
    setPicking(false);
  };
  /** Files from anywhere on the computer: remembered on this device (Chrome/Edge); the library's choice goes. */
  const pickComputer = async () => {
    const handles = await pickOriginalFiles(L.fileTypes);
    if (!handles.length || !f) return;
    const o: LocalOriginal = { handles, ...(remembered?.zoom ? { zoom: remembered.zoom } : {}) };
    await saveLocalOriginal(f, path, o);
    if (saved) patchSong(path, { original: undefined });
    setVisit(null);
    setAccess('granted');
    setRemembered(o);
    setPicking(false);
  };
  const pickVisit = (fs: File[]) => {
    setVisit(fs.map((file, i) => ({ id: `visit:${i}:${file.name}`, title: file.name, refs: [{ name: file.name, getFile: async () => file }], kind: file.name })));
    setPicking(false);
  };
  const allow = async () => {
    if (remembered && (await requestAccess(remembered.handles))) setAccess('granted');
  };

  const fromComputer = !visit && remembered ? remembered : null;
  const parts = visit ?? (fromComputer ? fromComputer.handles.map(handlePart) : paths.map(libraryPart));
  let body;
  if (remembered === undefined || hidden === null) body = <p class="muted small edit-original-msg">{t().editor.loading}</p>;
  else if (picking || parts.length === 0)
    body = (
      <Picker
        path={path}
        current={fromComputer || visit ? [] : paths}
        onPick={pick}
        onComputer={canRememberFiles() && f ? pickComputer : null}
        onVisit={pickVisit}
        onCancel={parts.length ? () => setPicking(false) : onClose}
      />
    );
  else if (fromComputer && access === 'prompt')
    body = (
      <div class="edit-original-pick">
        <div class="edit-original-bar">
          <strong>{L.title}</strong>
          <button class="link" onClick={onClose} aria-label={L.close} title={L.close}>✕</button>
        </div>
        <p>{L.askAccess(fromComputer.handles.length)}</p>
        <button class="primary" onClick={() => void allow()}>{L.allow}</button>
        <button onClick={() => setPicking(true)}>{L.change}</button>
      </div>
    );
  else
    body = (
      <Viewer
        key={parts.map((p) => p.id).join('\n')}
        parts={parts}
        view={visit ? { paths: [] } : fromComputer ? { paths: [], page: fromComputer.page, zoom: fromComputer.zoom } : (saved ?? { paths })}
        onView={
          visit
            ? () => {}
            : fromComputer
              ? (v) => {
                  const o = { ...fromComputer, ...(v.page ? { page: v.page } : {}), ...(v.zoom ? { zoom: v.zoom } : {}) };
                  setRemembered(o);
                  if (f) void saveLocalOriginal(f, path, o);
                }
              : (v) => patchSong(path, { original: { ...(saved ?? {}), paths, ...v } })
        }
        onChange={() => setPicking(true)}
        onClose={onClose}
      />
    );
  return (
    <section class="edit-original" style={{ width: `${clampWidth(width)}px` }} aria-label={L.title}>
      {body}
      <div class="edit-original-edge" role="separator" aria-orientation="vertical" title={L.resize} onPointerDown={startResize} />
    </section>
  );
}

function clampWidth(w: number) {
  return Math.round(Math.max(MIN_WIDTH, Math.min(w, window.innerWidth * 0.6)));
}

/**
 * Tick one or more photos/PDFs; the order they are ticked in is the reading order (shown as numbers). Hidden photo
 * folders (`.fotos` …) come first as a tree, then the library's sheet music, then files from the computer.
 */
function Picker({ path, current, onPick, onComputer, onVisit, onCancel }: {
  path: LibraryKey;
  current: LibraryKey[];
  onPick: (list: LibraryKey[]) => void;
  /** Pick files anywhere and remember them (null: this browser can't, so `onVisit` is used). */
  onComputer: (() => Promise<void>) | null;
  onVisit: (fs: File[]) => void;
  onCancel: () => void;
}) {
  const L = t().editor.original;
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<LibraryKey[]>(current);
  const all = useMemo(() => originalCandidates(path, files.value.keys(), library.value), [path, files.value]);
  const hidden = hiddenFiles.value;
  const q = query.trim().toLowerCase();
  const tree = useMemo(() => photoTree([...(hidden?.keys() ?? [])].filter((k) => !q || k.toLowerCase().includes(q))), [hidden, q]);
  const shown = q ? all.filter((k) => `${displayTitle(k, library.value.songs[k])} ${k}`.toLowerCase().includes(q)) : all;
  const any = all.length > 0 || (hidden?.size ?? 0) > 0;
  const input = useRef<HTMLInputElement>(null);
  const toggle = (k: LibraryKey) => setChosen((c) => togglePart(c, k));
  return (
    <div class="edit-original-pick">
      <div class="edit-original-bar">
        <strong>{L.pickTitle}</strong>
        <button class="link" onClick={onCancel}>{L.cancel}</button>
      </div>
      <p class="muted small">{L.pickHint}</p>
      {any && (
        <input type="search" placeholder={L.search} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} aria-label={L.search} />
      )}
      <div class="edit-original-lists">
        {tree.length > 0 && (
          <section>
            <h3>{L.hiddenTitle}</h3>
            <p class="muted small">{L.hiddenHint}</p>
            <ul class="edit-original-tree">
              {tree.map((node) => (
                <FolderNode key={node.path} node={node} depth={0} chosen={chosen} toggle={toggle} setChosen={setChosen} searching={!!q} />
              ))}
            </ul>
          </section>
        )}
        {shown.length > 0 && (
          <section>
            <h3>{L.libraryTitle}</h3>
            <ul class="edit-original-list">
              {shown.map((k) => (
                <li key={k}>
                  <PartButton k={k} n={chosen.indexOf(k)} toggle={toggle}>
                    <span>{displayTitle(k, library.value.songs[k])}</span>
                    <span class="muted small">
                      {fileTypeLabel(k)} · {k.replace(/\/$/, '')}
                    </span>
                  </PartButton>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!any && <p class="muted small">{L.none}</p>}
        {any && q && tree.length === 0 && shown.length === 0 && <p class="muted small">{L.noMatch}</p>}
      </div>
      {any && (
        <button class="primary" disabled={chosen.length === 0} onClick={() => onPick(chosen)}>
          {L.use(chosen.length)}
        </button>
      )}
      <button class={any ? '' : 'primary'} onClick={() => (onComputer ? void onComputer() : input.current?.click())}>{L.fromComputer}</button>
      <p class="muted small">{onComputer ? L.fromComputerRemembered : L.fromComputerHint}</p>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/*,.pdf,application/pdf"
        hidden
        onChange={(e) => {
          const fs = [...((e.target as HTMLInputElement).files ?? [])];
          if (fs.length) onVisit(fs);
        }}
      />
    </div>
  );
}

function PartButton({ k, n, toggle, children }: { k: LibraryKey; n: number; toggle: (k: LibraryKey) => void; children: preact.ComponentChildren }) {
  return (
    <button class={n >= 0 ? 'chosen' : ''} aria-pressed={n >= 0} onClick={() => toggle(k)}>
      <span class="edit-original-num" aria-hidden="true">{n >= 0 ? n + 1 : ''}</span>
      <span class="edit-original-item">{children}</span>
    </button>
  );
}

/**
 * A folder of the hidden photos: opens and closes; "All" ticks every photo in it (and its subfolders) in reading
 * order. Top folders start open, deeper ones closed unless they hold a ticked photo; while searching all are open.
 */
function FolderNode({ node, depth, chosen, toggle, setChosen, searching }: {
  node: PhotoFolder;
  depth: number;
  chosen: LibraryKey[];
  toggle: (k: LibraryKey) => void;
  setChosen: (fn: (c: LibraryKey[]) => LibraryKey[]) => void;
  searching: boolean;
}) {
  const L = t().editor.original;
  const inside = filesIn(node);
  const [open, setOpen] = useState(() => depth === 0 || inside.some((k) => chosen.includes(k)));
  const shown = open || searching;
  const ticked = inside.filter((k) => chosen.includes(k)).length;
  const allTicked = ticked === inside.length;
  return (
    <li>
      <div class="edit-original-folder">
        <button class="edit-original-fold" aria-expanded={shown} onClick={() => setOpen(!shown)}>
          <span class="edit-original-caret" aria-hidden="true">{shown ? '▾' : '▸'}</span>
          <span class="edit-original-fname">{node.name}</span>
          <span class="muted small">{ticked ? L.ticked(ticked, inside.length) : inside.length}</span>
        </button>
        <button class="small" onClick={() => setChosen((c) => togglePartsOf(c, inside))} title={allTicked ? L.noneTitle : L.allTitle}>
          {allTicked ? L.none2 : L.all}
        </button>
      </div>
      {shown && (
        <ul>
          {node.folders.map((sub) => (
            <FolderNode key={sub.path} node={sub} depth={depth + 1} chosen={chosen} toggle={toggle} setChosen={setChosen} searching={searching} />
          ))}
          {node.files.map((k) => (
            <li key={k}>
              <PartButton k={k} n={chosen.indexOf(k)} toggle={toggle}>
                <span>{k.split('/').pop()}</span>
              </PartButton>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Viewer({ parts, view, onView, onChange, onClose }: {
  parts: Part[];
  view: OriginalRef;
  onView: (v: Partial<OriginalRef>) => void;
  onChange: () => void;
  onClose: () => void;
}) {
  const L = t().editor.original;
  const [docs, setDocs] = useState<SheetDoc[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(view.page ?? 1);
  const [zoom, setZoom] = useState(view.zoom ?? 1);
  const [clean, setClean] = useState(() => localStorage.getItem(CLEAN_KEY) === '1');
  const toggleClean = () => {
    localStorage.setItem(CLEAN_KEY, clean ? '0' : '1');
    setClean(!clean);
  };
  const [scrollRef, size] = useSize<HTMLDivElement>();

  // Opens all parts once (the pane is keyed by them).
  useEffect(() => {
    let cancelled = false;
    let loaded: SheetDoc[] = [];
    Promise.all(parts.map((p) => openSheet(p.refs, p.kind)))
      .then((ds) => {
        loaded = ds;
        if (cancelled) return ds.forEach((d) => d.destroy());
        setDocs(ds);
        const total = ds.reduce((n, d) => n + d.numPages, 0);
        setPage((p) => Math.min(Math.max(1, p), total));
      })
      .catch((e: Error) => setError(e.name === 'NotFoundError' ? L.moved : L.error(e.message)));
    return () => {
      cancelled = true;
      loaded.forEach((d) => d.destroy());
    };
  }, []);

  const counts = docs?.map((d) => d.numPages) ?? [];
  const pages = counts.reduce((n, c) => n + c, 0);
  const at = pagePart(counts, page);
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

  // With several parts the title names the one shown (and its number).
  const title = parts.length > 1 && at ? `${at.part + 1}. ${parts[at.part].title}` : (parts[0]?.title ?? '');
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
        <button class={`edit-original-clean ${clean ? 'active' : ''}`} aria-pressed={clean} onClick={toggleClean} title={t().sheet.cleanTitle}>
          {t().sheet.cleanUp}
        </button>
        <button class="link" onClick={onClose} aria-label={L.close} title={L.close}>✕</button>
      </div>
      <div class={`edit-original-scroll ${clean ? 'clean' : ''}`} ref={scrollRef} onPointerDown={pan} onWheel={wheel}>
        {error && <p class="notice error">{error}</p>}
        {!docs && !error && <p class="muted small">{t().editor.loading}</p>}
        {docs && at && <Page doc={docs[at.part]} page={at.page} width={Math.max(0, size.width - 2) * zoom} />}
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
