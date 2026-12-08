// The library: every entry of the folder with filters, sorting and the detail panel. Parts of it are in library/.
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
  formatRelativeDay,
  matchesFilter,
  songStats,
  type FileKind,
  type SongEntry,
  type SongStats,
  type Status,
} from '../lib/library';
import { existingPaths, files, folder, library, metadataProgress, pageFiles, rescan } from '../lib/store';
import { songHref } from '../lib/router';
import { masteredCount } from '../lib/sections';
import { StatusSelect } from './common';
import { t } from '../lib/i18n';
import { excludeTag, filter, includeTag, selected, setF, sortKey } from './library/state';
import { Detail } from './library/Detail';
import { TagFilter } from './library/TagFilter';
import { Orphans, TagManager } from './library/Cleanup';
import { DataBackup } from './library/DataBackup';
import { PhoneList } from './library/PhoneList';
import { PHONE, useMedia } from './hooks';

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
  const tags = allTags(lib, existingPaths.value);
  // Counts per file type for the type switch, after the other filters.
  const others = [...files.value.keys()].filter((p) => lib.songs[p] && matchesFilter(p, lib.songs[p], { ...f, kind: '' }));
  const kindCount = (k: FileKind | '') => (k ? others.filter((p) => fileKind(p) === k).length : others.length);
  const sel = selected.value && lib.songs[selected.value] ? selected.value : null;
  const L = t().library;
  const phone = useMedia(PHONE);

  const th = (key: typeof sortKey.value, label: string, cls = '') => {
    const sorted = sortKey.value === key;
    return (
      <th class={`sortable ${sorted ? 'sorted' : ''} ${cls}`} aria-sort={sorted ? (key === 'last' ? 'descending' : 'ascending') : undefined}>
        <button class="th-sort" onClick={() => (sortKey.value = key)}>
          {label}
        </button>
      </th>
    );
  };
  const filtered = rows.length < files.value.size;
  const toggleRow = (path: string) => (selected.value = sel === path ? null : path);

  return (
    <div class={`page library ${sel ? 'with-detail' : ''}`}>
      <div class="library-main">
        <h1 class="sr-only">{t().nav.library}</h1>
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
          {/* Phones show a list without the table's sortable header, so sorting is a select there. */}
          <label class="sort-select">
            <span class="sr-only">{L.sortBy}</span>
            <select value={sortKey.value} onChange={(e) => (sortKey.value = e.currentTarget.value as typeof sortKey.value)}>
              {(['title', 'artist', 'status', 'last'] as const).map((k) => (
                <option value={k}>{L.sortOption(L.col[k])}</option>
              ))}
            </select>
          </label>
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
          {filtered && (
            <button class="small" onClick={() => (filter.value = EMPTY_FILTER)}>
              {L.clearFilters}
            </button>
          )}
          <button onClick={() => void rescan()} title={folder.value?.refreshAsks ? L.rescanTitleBrowser : L.rescanTitle}>
            {L.rescan}
          </button>
        </div>

        {files.value.size === 0 ? (
          <div class="empty">
            <p>{L.empty}</p>
            <p>{L.emptyHint}</p>
          </div>
        ) : phone ? (
          <PhoneList rows={rows} selected={sel} toggle={toggleRow} />
        ) : (
          <table class="songs">
            <thead>
              <tr>
                {th('title', L.col.title)}
                {th('artist', L.col.artist)}
                <th>{L.col.tags}</th>
                {th('status', L.col.status)}
                <th class="col-sections">{L.col.sections}</th>
                {th('last', L.col.last, 'col-last')}
                <th class="num col-minutes">{L.col.minutes}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ path, song, stats: st }) => (
                <tr
                  key={path}
                  class={sel === path ? 'selected' : ''}
                  onClick={() => toggleRow(path)}
                >
                  <td>
                    <span class={`file-type file-${fileKind(path)}`} title={typeTitle(path)}>
                      {fileTypeLabel(path)}
                    </span>
                    <a href={songHref(path)} onClick={(e) => e.stopPropagation()} class="song-link">
                      {displayTitle(path, song)}
                    </a>
                    <button
                      data-edit={path}
                      class="icon row-edit"
                      aria-label={L.editDetails(displayTitle(path, song))}
                      aria-expanded={sel === path}
                      title={L.editDetails(displayTitle(path, song))}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleRow(path);
                      }}
                    >
                      <span aria-hidden="true">✎</span>
                    </button>
                    <div class="path muted">
                      {path}
                      {isPhotoGroup(path) && ` · ${L.photos(pageCount(path))}`}
                    </div>
                  </td>
                  <td>{song.artist}</td>
                  <td>
                    {song.tags.map((t) => (
                      <button
                        class="tag tag-chip"
                        title={L.tagTitle}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (e.altKey) excludeTag(t);
                          else if (!f.tags.includes(t)) includeTag(t);
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </td>
                  <td>
                    <StatusSelect path={path} status={song.status} />
                  </td>
                  <td class="muted col-sections">
                    {song.sections?.length ? L.sectionsMastered(masteredCount(song.sections), song.sections.length) : '–'}
                  </td>
                  <td class="col-last">{formatRelativeDay(st?.lastPracticed ?? null)}</td>
                  <td class="num col-minutes">{st?.totalMinutes ?? 0}</td>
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

function pageCount(path: string): number {
  return pageFiles.value.get(path)?.length ?? 0;
}

function typeTitle(path: string): string {
  const L = t().library.type;
  if (isPhotoGroup(path)) return L.photoFolder;
  if (isImageFile(path)) return L.photo;
  return fileKind(path) === 'sheet' ? L.pdf : L.tab;
}
