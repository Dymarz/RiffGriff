import { signal } from '@preact/signals';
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
  removeSong,
  songStats,
  updateSong,
  type FileKind,
  type Filter,
  type SongEntry,
  type SongStats,
  type Status,
} from '../lib/library';
import { files, library, mutate, orphans, pageFiles, rescan, songHref } from '../lib/store';
import { masteredCount } from '../lib/sections';
import { StatusSelect } from './common';
import { t } from '../lib/i18n';

// Module-level so the filter survives switching views.
const filter = signal<Filter>(EMPTY_FILTER);
const sortKey = signal<'title' | 'artist' | 'status' | 'last'>('title');
const selected = signal<string | null>(null);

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

export function LibraryView() {
  const lib = library.value;
  const stats = songStats(lib);
  const f = filter.value;
  const rows: Row[] = [...files.value.keys()]
    .filter((p) => lib.songs[p] && matchesFilter(p, lib.songs[p], f))
    .map((p) => ({ path: p, song: lib.songs[p], stats: stats.get(p) }))
    .sort(compare);
  const tags = allTags(lib);
  // Counts per file type for the type switch, after the other filters.
  const others = [...files.value.keys()].filter((p) => lib.songs[p] && matchesFilter(p, lib.songs[p], { ...f, kind: '' }));
  const kindCount = (k: FileKind | '') => (k ? others.filter((p) => fileKind(p) === k).length : others.length);
  const sel = selected.value && lib.songs[selected.value] ? selected.value : null;
  const setF = (patch: Partial<Filter>) => (filter.value = { ...filter.value, ...patch });
  const L = t().library;
  // A tag is either shown only or left out, never both.
  const onlyTag = (t: string) => setF({ tag: t, exclude: f.exclude.filter((x) => x !== t) });
  const excludeTag = (t: string) =>
    setF({ exclude: f.exclude.includes(t) ? f.exclude : [...f.exclude, t], tag: f.tag === t ? '' : f.tag });
  const includeAgain = (t: string) => setF({ exclude: f.exclude.filter((x) => x !== t) });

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
          <select value={f.tag} onChange={(e) => onlyTag((e.target as HTMLSelectElement).value)}>
            <option value="">{L.allTags}</option>
            {tags.map((t) => (
              <option value={t}>{t}</option>
            ))}
          </select>
          <select
            value=""
            aria-label={L.hideLabel}
            title={L.hideTitle}
            onChange={(e) => {
              const el = e.target as HTMLSelectElement;
              if (el.value) excludeTag(el.value);
              el.value = '';
            }}
          >
            <option value="">{f.exclude.length ? L.hideAnother : L.hideTag}</option>
            {tags
              .filter((t) => !f.exclude.includes(t))
              .map((t) => (
                <option value={t}>{t}</option>
              ))}
          </select>
          {f.exclude.map((t) => (
            <button key={t} class="tag excluded" onClick={() => includeAgain(t)} title={L.showAgain(t)}>
              <span class="tag-not">{L.not}</span> {t} <span aria-hidden="true">✕</span>
            </button>
          ))}
          <div class="spacer" />
          <span class="muted">{L.count(rows.length, files.value.size)}</span>
          <button onClick={() => void rescan()} title={L.rescanTitle}>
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
                          else onlyTag(t);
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

        <Orphans />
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
        {L.added} {formatDate(new Date(song.addedAt))}
      </p>
    </aside>
  );
}

function Orphans() {
  const list = orphans.value;
  if (list.length === 0) return null;
  const L = t().library;
  return (
    <details class="orphans">
      <summary>
        {L.orphans(list.length)}
      </summary>
      <p class="muted">{L.orphansText}</p>
      <ul>
        {list.map((p) => (
          <li key={p}>
            <code>{p}</code>{' '}
            <button
              class="danger small"
              onClick={() => {
                if (confirm(L.confirmDelete(p))) mutate((lib) => removeSong(lib, p));
              }}
            >
              {L.delete}
            </button>
          </li>
        ))}
      </ul>
    </details>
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
