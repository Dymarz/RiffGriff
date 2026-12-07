import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  EMPTY_FILTER,
  STATUSES,
  fileKindLabel,
  statusLabel,
  allTags,
  displayTitle,
  fileKind,
  isImageFile,
  isPhotoGroup,
  fileTypeLabel,
  formatDate,
  formatRelativeDay,
  matchesFilter,
  parseTags,
  mostlyOrphaned,
  removeSongs,
  removeTags,
  tagUsage,
  songStats,
  updateSong,
  type FileKind,
  type Filter,
  type SongEntry,
  type SongStats,
  type Status,
} from '../lib/library';
import {
  existingPaths,
  exportLibrary,
  files,
  folder,
  library,
  metadataProgress,
  mutate,
  orphans,
  pageFiles,
  readLibraryFile,
  replaceLibrary,
  rescan,
  showToast,
  songHref,
} from '../lib/store';
import { chooseJsonFile } from '../lib/fs';
import { masteredCount } from '../lib/sections';
import { StatusSelect } from './common';
import { t } from '../lib/i18n';

// Module-level so the filter survives switching views.
const filter = signal<Filter>(EMPTY_FILTER);
const sortKey = signal<'title' | 'artist' | 'status' | 'last'>('title');
const selected = signal<string | null>(null);
const managerOpen = signal(false);

const setF = (patch: Partial<Filter>) => (filter.value = { ...filter.value, ...patch });
/** A tag is either shown or left out, never both. Picking the active state again clears it. */
function includeTag(tag: string) {
  const f = filter.value;
  setF({ tags: f.tags.includes(tag) ? f.tags.filter((x) => x !== tag) : [...f.tags, tag], exclude: f.exclude.filter((x) => x !== tag) });
}
function excludeTag(tag: string) {
  const f = filter.value;
  setF({ exclude: f.exclude.includes(tag) ? f.exclude.filter((x) => x !== tag) : [...f.exclude, tag], tags: f.tags.filter((x) => x !== tag) });
}
function dropFromFilter(tags: string[]) {
  const f = filter.value;
  setF({ tags: f.tags.filter((x) => !tags.includes(x)), exclude: f.exclude.filter((x) => !tags.includes(x)) });
}

type Row = { path: string; song: SongEntry; stats?: SongStats };

const STATUS_ORDER: Record<Status, number> = { learning: 0, refresh: 1, wishlist: 2, mastered: 3 };

function compare(a: Row, b: Row): number {
  const ta = displayTitle(a.path, a.song);
  const tb = displayTitle(b.path, b.song);
  switch (sortKey.value) {
    case 'artist':
      return (a.song.artist ?? '').localeCompare(b.song.artist ?? '') || ta.localeCompare(tb);
    case 'status':
      return STATUS_ORDER[a.song.status] - STATUS_ORDER[b.song.status] || ta.localeCompare(tb);
    case 'last': {
      const la = a.stats?.lastPracticed ?? '';
      const lb = b.stats?.lastPracticed ?? '';
      return la === lb ? ta.localeCompare(tb) : la < lb ? 1 : -1; // most recent first
    }
    default:
      return ta.localeCompare(tb);
  }
}

/** "2026-12-04" as local midnight; new Date(string) would read it as UTC (a day early west of UTC). */
function localDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function LibraryView() {
  const lib = library.value;
  const stats = songStats(lib);
  const f = filter.value;
  const rows: Row[] = [...files.value.keys()]
    .filter((p) => lib.songs[p] && matchesFilter(p, lib.songs[p], f))
    .map((p) => ({ path: p, song: lib.songs[p], stats: stats.get(p) }))
    .sort(compare);
  const tags = allTags(lib, existingPaths.value);
  // Counts per file type for the type switch, after the other filters.
  const others = [...files.value.keys()].filter((p) => lib.songs[p] && matchesFilter(p, lib.songs[p], { ...f, kind: '' }));
  const kindCount = (k: FileKind | '') => (k ? others.filter((p) => fileKind(p) === k).length : others.length);
  const sel = selected.value && lib.songs[selected.value] ? selected.value : null;
  const L = t().library;

  const th = (key: typeof sortKey.value, label: string) => (
    <th class={`sortable ${sortKey.value === key ? 'sorted' : ''}`} onClick={() => (sortKey.value = key)}>
      {label}
    </th>
  );

  return (
    <div class={`page library ${sel ? 'with-detail' : ''}`}>
      <div class="library-main">
        <div class="toolbar">
          <div class="segmented" role="group" aria-label={L.fileType}>
            {(['', 'tab', 'sheet'] as const).map((k) => (
              <button key={k} class={f.kind === k ? 'active' : ''} aria-pressed={f.kind === k} onClick={() => setF({ kind: k })}>
                {k ? fileKindLabel(k) : L.all}
                <span class="count">{kindCount(k)}</span>
              </button>
            ))}
          </div>
          <input
            type="search"
            placeholder={L.search}
            value={f.query}
            onInput={(e) => setF({ query: (e.target as HTMLInputElement).value })}
            autoFocus
          />
          <select value={f.status} onChange={(e) => setF({ status: (e.target as HTMLSelectElement).value as Status | '' })}>
            <option value="">{L.allStatuses}</option>
            {STATUSES.map((s) => (
              <option value={s}>{statusLabel(s)}</option>
            ))}
          </select>
          <TagFilter />
          {f.tags.length > 1 && (
            <button
              class="tag-mode"
              onClick={() => setF({ tagMode: f.tagMode === 'all' ? 'any' : 'all' })}
              title={L.tagModeTitle}
            >
              {f.tagMode === 'all' ? L.tagModeAll : L.tagModeAny}
            </button>
          )}
          {f.tags.map((t) => (
            <button key={t} class="tag included" onClick={() => includeTag(t)} title={L.removeFromFilter(t)}>
              <span aria-hidden="true">✓</span> {t} <span aria-hidden="true">✕</span>
            </button>
          ))}
          {f.exclude.map((t) => (
            <button key={t} class="tag excluded" onClick={() => excludeTag(t)} title={L.showAgain(t)}>
              <span class="tag-not">{L.not}</span> {t} <span aria-hidden="true">✕</span>
            </button>
          ))}
          <div class="spacer" />
          {metadataProgress.value && (
            <span class="muted" role="status">
              {L.readingTitles(metadataProgress.value.done, metadataProgress.value.total)}
            </span>
          )}
          <span class="muted">{L.count(rows.length, files.value.size)}</span>
          <button onClick={() => rescan()} title={folder.value?.kind === 'browser' ? L.rescanTitleBrowser : L.rescanTitle}>
            {L.rescan}
          </button>
        </div>

        {files.value.size === 0 ? (
          <div class="empty">
            <p>{L.empty}</p>
            <p>{L.emptyHint}</p>
          </div>
        ) : (
          <table class="songs">
            <thead>
              <tr>
                {th('title', L.col.title)}
                {th('artist', L.col.artist)}
                <th>{L.col.tags}</th>
                {th('status', L.col.status)}
                <th>{L.col.sections}</th>
                {th('last', L.col.last)}
                <th class="num">{L.col.minutes}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ path, song, stats: st }) => (
                <tr
                  key={path}
                  class={sel === path ? 'selected' : ''}
                  onClick={() => (selected.value = sel === path ? null : path)}
                >
                  <td>
                    <span class={`file-type file-${fileKind(path)}`} title={typeTitle(path)}>
                      {fileTypeLabel(path)}
                    </span>
                    <a href={songHref(path)} onClick={(e) => e.stopPropagation()} class="song-link">
                      {displayTitle(path, song)}
                    </a>
                    <div class="path muted">
                      {path}
                      {isPhotoGroup(path) && ` · ${L.photos(pageCount(path))}`}
                    </div>
                  </td>
                  <td>{song.artist}</td>
                  <td>
                    {song.tags.map((t) => (
                      <span
                        class="tag"
                        title={L.tagTitle}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (e.altKey) excludeTag(t);
                          else if (!f.tags.includes(t)) includeTag(t);
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </td>
                  <td>
                    <StatusSelect path={path} status={song.status} />
                  </td>
                  <td class="muted">
                    {song.sections?.length ? L.sectionsMastered(masteredCount(song.sections), song.sections.length) : '–'}
                  </td>
                  <td>{formatRelativeDay(st?.lastPracticed ?? null)}</td>
                  <td class="num">{st?.totalMinutes ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <TagManager />
        <Orphans />
        <DataBackup />
      </div>
      {sel && <Detail key={sel} path={sel} song={lib.songs[sel]} tags={tags} />}
    </div>
  );
}

function Detail({ path, song, tags }: { path: string; song: SongEntry; tags: string[] }) {
  const set = (patch: Partial<SongEntry>) => mutate((lib) => updateSong(lib, path, patch));
  const val = (e: Event) => (e.target as HTMLInputElement | HTMLTextAreaElement).value;
  const L = t().library;
  return (
    <aside class="detail">
      <div class="detail-head">
        <h2>{displayTitle(path, song)}</h2>
        <button class="icon" onClick={() => (selected.value = null)} title={L.close}>
          ✕
        </button>
      </div>
      <a class="primary button" href={songHref(path)}>
        {L.openPractice}
      </a>
      <label>
        {L.title}
        <input value={song.title ?? ''} placeholder={displayTitle(path)} onChange={(e) => set({ title: val(e).trim() })} />
      </label>
      <label>
        {L.artist}
        <input value={song.artist ?? ''} onChange={(e) => set({ artist: val(e).trim() || undefined })} />
      </label>
      <label>
        {t().statusLabel}
        <StatusSelect path={path} status={song.status} />
      </label>
      <label>
        <span>
          {L.tags} <span class="muted">{L.commaSeparated}</span>
        </span>
        <input
          value={song.tags.join(', ')}
          list="tag-suggestions"
          onChange={(e) => set({ tags: parseTags(val(e)) })}
        />
        <datalist id="tag-suggestions">
          {tags.map((t) => (
            <option value={t} />
          ))}
        </datalist>
      </label>
      <label>
        {L.source}
        <input
          value={song.source}
          placeholder={L.sourcePlaceholder}
          onChange={(e) => set({ source: val(e).trim() })}
        />
      </label>
      <label>
        {L.notes}
        <textarea rows={6} value={song.notes} onChange={(e) => set({ notes: val(e) })} />
      </label>
      <p class="muted small">
        {L.file} {path}
        <br />
        {L.added} {formatDate(localDay(song.addedAt))}
      </p>
    </aside>
  );
}

/** Selection that forgets keys which are no longer in `keys`. */
function useSelection(keys: string[]) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const live = new Set(keys.filter((k) => sel.has(k)));
  const toggle = (k: string) => {
    const next = new Set(live);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setSel(next);
  };
  return { sel: live, set: (ks: string[]) => setSel(new Set(ks)), toggle };
}

function SelectAll({ keys, sel, set }: { keys: string[]; sel: Set<string>; set: (ks: string[]) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const some = keys.some((k) => sel.has(k));
  const all = keys.length > 0 && keys.every((k) => sel.has(k));
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = some && !all;
  });
  return (
    <label class="select-all">
      <input
        ref={ref}
        type="checkbox"
        checked={all}
        onChange={() => set(all ? [...sel].filter((k) => !keys.includes(k)) : [...new Set([...sel, ...keys])])}
      />
      {t().library.selectAll}
    </label>
  );
}

/** One button with a list of all tags: ✓ shows only songs with the tag, ✕ hides them. */
function TagFilter() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const f = filter.value;
  const L = t().library;
  const usage = tagUsage(library.value, existingPaths.value).filter((u) => u.songs > 0);
  const q = query.trim().toLowerCase();
  const shown = q ? usage.filter((u) => u.tag.toLowerCase().includes(q)) : usage;
  const active = f.tags.length + f.exclude.length;
  return (
    <div class="tag-filter" ref={ref}>
      <button class={active ? 'active' : ''} onClick={() => setOpen(!open)} aria-expanded={open} title={L.tagFilterTitle}>
        {L.tagFilter}
        {active > 0 && <span class="count">{active}</span>} ▾
      </button>
      {open && (
        <div class="tag-popover" role="dialog" aria-label={L.tagFilterTitle}>
          <input
            type="search"
            placeholder={L.findTag}
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            autoFocus
          />
          <ul class="tag-list">
            {shown.map(({ tag, songs }) => {
              const inc = f.tags.includes(tag);
              const exc = f.exclude.includes(tag);
              return (
                <li key={tag} class={inc ? 'inc' : exc ? 'exc' : ''}>
                  <span class="tag-name">{tag}</span>
                  <span class="muted small">{songs}</span>
                  <button class={`tri inc ${inc ? 'on' : ''}`} aria-pressed={inc} onClick={() => includeTag(tag)} title={L.onlyWith(tag)}>
                    ✓
                  </button>
                  <button class={`tri exc ${exc ? 'on' : ''}`} aria-pressed={exc} onClick={() => excludeTag(tag)} title={L.hideWith(tag)}>
                    ✕
                  </button>
                </li>
              );
            })}
            {shown.length === 0 && <li class="muted">{L.noTags}</li>}
          </ul>
          <div class="tag-popover-actions">
            <button disabled={!active} onClick={() => setF({ tags: [], exclude: [] })}>
              {L.clearTags}
            </button>
            <button
              onClick={() => {
                setOpen(false);
                managerOpen.value = true;
                requestAnimationFrame(() => document.querySelector('.tag-manager')?.scrollIntoView({ behavior: 'smooth' }));
              }}
            >
              {L.manageTags}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Remove tags from every entry, e.g. old folder names after reorganising. */
function TagManager() {
  const usage = tagUsage(library.value, existingPaths.value);
  const [query, setQuery] = useState('');
  const { sel, set, toggle } = useSelection(usage.map((u) => u.tag));
  if (usage.length === 0) return null;
  const L = t().library;
  const unused = usage.filter((u) => u.songs === 0).map((u) => u.tag);
  const q = query.trim().toLowerCase();
  const shown = q ? usage.filter((u) => u.tag.toLowerCase().includes(q)) : usage;
  const remove = () => {
    const tags = [...sel];
    if (!confirm(L.confirmRemoveTags(tags.length))) return;
    mutate((lib) => removeTags(lib, tags));
    dropFromFilter(tags);
    set([]);
  };
  return (
    <details
      class="tag-manager cleanup"
      open={managerOpen.value}
      onToggle={(e) => (managerOpen.value = (e.target as HTMLDetailsElement).open)}
    >
      <summary>{L.tagManager(usage.length, unused.length)}</summary>
      <p class="muted">{L.tagManagerText}</p>
      <div class="cleanup-bar">
        <SelectAll keys={shown.map((u) => u.tag)} sel={sel} set={set} />
        <button disabled={unused.length === 0} onClick={() => set(unused)}>
          {L.selectUnused(unused.length)}
        </button>
        <input type="search" placeholder={L.findTag} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
        <div class="spacer" />
        <button class="danger" disabled={sel.size === 0} onClick={remove}>
          {L.removeTags(sel.size)}
        </button>
      </div>
      <ul class="tag-check-list">
        {shown.map((u) => (
          <li key={u.tag}>
            <label>
              <input type="checkbox" checked={sel.has(u.tag)} onChange={() => toggle(u.tag)} />
              <span class={`tag ${u.songs === 0 ? 'unused' : ''}`}>{u.tag}</span>
              <span class="muted small">{u.songs === 0 ? L.unused : L.songCount(u.songs)}</span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Orphans() {
  const list = orphans.value;
  const { sel, set, toggle } = useSelection(list);
  if (list.length === 0) return null;
  const L = t().library;
  const suspicious = mostlyOrphaned(list.length, Object.keys(library.value.songs).length);
  const remove = () => {
    const paths = [...sel];
    // Most entries orphaned: probably the wrong folder. Ask twice before deleting many.
    if (suspicious && paths.length > 1 && !confirm(L.confirmWrongFolder(folder.value?.name ?? ''))) return;
    const ok = paths.length === 1 ? confirm(L.confirmDelete(paths[0])) : confirm(L.confirmDeleteMany(paths.length));
    if (!ok) return;
    mutate((lib) => removeSongs(lib, paths));
    set([]);
  };
  return (
    <details class="orphans cleanup">
      <summary>{L.orphans(list.length)}</summary>
      <p class="muted">{L.orphansText}</p>
      {suspicious && <p class="notice warn">{L.wrongFolderHint(folder.value?.name ?? '')}</p>}
      <div class="cleanup-bar">
        <SelectAll keys={list} sel={sel} set={set} />
        <div class="spacer" />
        <button class="danger" disabled={sel.size === 0} onClick={remove}>
          {L.deleteSelected(sel.size)}
        </button>
      </div>
      <ul>
        {list.map((p) => (
          <li key={p}>
            <label>
              <input type="checkbox" checked={sel.has(p)} onChange={() => toggle(p)} />
              <code>{p}</code>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Where the data lives, with download and load of library.json (the only backup for a browser folder). */
function DataBackup() {
  const f = folder.value;
  if (!f) return null;
  const L = t().library;
  const load = () =>
    chooseJsonFile(async (file) => {
      try {
        const next = await readLibraryFile(file);
        const cur = library.value;
        const count = (l: typeof cur) => ({ songs: Object.keys(l.songs).length, sessions: l.sessions.length });
        if (!confirm(L.confirmLoad(file.name, count(next), count(cur), f.kind === 'browser'))) return;
        await replaceLibrary(next);
        showToast(L.loaded);
      } catch (e) {
        showToast((e as Error).message, 'error', 10000);
      }
    });
  return (
    <section class="data-backup">
      <p class="muted">{f.kind === 'browser' ? L.dataBrowser : L.dataFolder}</p>
      <div class="cleanup-bar">
        <button onClick={() => void exportLibrary()}>{L.download}</button>
        <button onClick={load}>{L.load}</button>
      </div>
    </section>
  );
}

function pageCount(path: string): number {
  return pageFiles.value.get(path)?.length ?? 0;
}

function typeTitle(path: string): string {
  const L = t().library.type;
  if (isPhotoGroup(path)) return L.photoFolder;
  if (isImageFile(path)) return L.photo;
  return fileKind(path) === 'sheet' ? L.pdf : L.tab;
}
