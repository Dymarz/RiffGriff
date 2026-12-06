import { signal } from '@preact/signals';
import {
  EMPTY_FILTER,
  FILE_KIND_LABEL,
  STATUSES,
  STATUS_LABEL,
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
          <div class="segmented" role="group" aria-label="File type">
            {(['', 'tab', 'sheet'] as const).map((k) => (
              <button key={k} class={f.kind === k ? 'active' : ''} aria-pressed={f.kind === k} onClick={() => setF({ kind: k })}>
                {k ? FILE_KIND_LABEL[k] : 'All'}
                <span class="count">{kindCount(k)}</span>
              </button>
            ))}
          </div>
          <input
            type="search"
            placeholder="Search title, artist, tag…"
            value={f.query}
            onInput={(e) => setF({ query: (e.target as HTMLInputElement).value })}
            autoFocus
          />
          <select value={f.status} onChange={(e) => setF({ status: (e.target as HTMLSelectElement).value as Status | '' })}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
          <select value={f.tag} onChange={(e) => onlyTag((e.target as HTMLSelectElement).value)}>
            <option value="">All tags</option>
            {tags.map((t) => (
              <option value={t}>{t}</option>
            ))}
          </select>
          <select
            value=""
            aria-label="Hide songs with this tag"
            title="Hide songs with this tag (or Alt+click a tag in the list)"
            onChange={(e) => {
              const el = e.target as HTMLSelectElement;
              if (el.value) excludeTag(el.value);
              el.value = '';
            }}
          >
            <option value="">{f.exclude.length ? 'Hide another tag…' : 'Hide tag…'}</option>
            {tags
              .filter((t) => !f.exclude.includes(t))
              .map((t) => (
                <option value={t}>{t}</option>
              ))}
          </select>
          {f.exclude.map((t) => (
            <button key={t} class="tag excluded" onClick={() => includeAgain(t)} title={`Show songs tagged “${t}” again`}>
              <span class="tag-not">not</span> {t} <span aria-hidden="true">✕</span>
            </button>
          ))}
          <div class="spacer" />
          <span class="muted">
            {rows.length} of {files.value.size}
          </span>
          <button onClick={() => void rescan()} title="Scan the folder for new files">
            ↻ Rescan
          </button>
        </div>

        {files.value.size === 0 ? (
          <div class="empty">
            <p>This folder has no Guitar Pro files, PDFs or photos of sheet music yet.</p>
            <p>Add .gp3/.gp4/.gp5/.gpx/.gp or .pdf files and click “Rescan”.</p>
          </div>
        ) : (
          <table class="songs">
            <thead>
              <tr>
                {th('title', 'Title')}
                {th('artist', 'Artist')}
                <th>Tags</th>
                {th('status', 'Status')}
                <th>Sections</th>
                {th('last', 'Last practiced')}
                <th class="num">Minutes</th>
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
                      {isPhotoGroup(path) && ` · ${pageCount(path)} ${pageCount(path) === 1 ? 'photo' : 'photos'}`}
                    </div>
                  </td>
                  <td>{song.artist}</td>
                  <td>
                    {song.tags.map((t) => (
                      <span
                        class="tag"
                        title="Click: show only this tag · Alt+click: hide this tag"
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
                    {song.sections?.length ? `${masteredCount(song.sections)}/${song.sections.length} mastered` : '–'}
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
  return (
    <aside class="detail">
      <div class="detail-head">
        <h2>{displayTitle(path, song)}</h2>
        <button class="icon" onClick={() => (selected.value = null)} title="Close">
          ✕
        </button>
      </div>
      <a class="primary button" href={songHref(path)}>
        Open and practice ▶
      </a>
      <label>
        Title
        <input value={song.title ?? ''} placeholder={displayTitle(path)} onChange={(e) => set({ title: val(e).trim() })} />
      </label>
      <label>
        Artist
        <input value={song.artist ?? ''} onChange={(e) => set({ artist: val(e).trim() || undefined })} />
      </label>
      <label>
        Status
        <StatusSelect path={path} status={song.status} />
      </label>
      <label>
        <span>
          Tags <span class="muted">(comma-separated)</span>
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
        Source
        <input
          value={song.source}
          placeholder="e.g. own transcription, URL, book"
          onChange={(e) => set({ source: val(e).trim() })}
        />
      </label>
      <label>
        Notes
        <textarea rows={6} value={song.notes} onChange={(e) => set({ notes: val(e) })} />
      </label>
      <p class="muted small">
        File: {path}
        <br />
        Added: {formatDate(new Date(song.addedAt))}
      </p>
    </aside>
  );
}

function Orphans() {
  const list = orphans.value;
  if (list.length === 0) return null;
  return (
    <details class="orphans">
      <summary>
        {list.length} orphaned {list.length === 1 ? 'entry' : 'entries'} (file not found)
      </summary>
      <p class="muted">
        These entries in library.json belong to files that were moved, renamed or deleted. Their practice log is
        kept until you delete them.
      </p>
      <ul>
        {list.map((p) => (
          <li key={p}>
            <code>{p}</code>{' '}
            <button
              class="danger small"
              onClick={() => {
                if (confirm(`Delete “${p}” and its practice log?`)) mutate((lib) => removeSong(lib, p));
              }}
            >
              Delete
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
  if (isPhotoGroup(path)) return 'Sheet music (folder of photos)';
  if (isImageFile(path)) return 'Sheet music (photo)';
  return fileKind(path) === 'sheet' ? 'Sheet music (PDF)' : 'Guitar Pro tab';
}
