// The detail panel of one entry: title, artist, tags, status, source, notes.
import { useEffect, useRef } from 'preact/hooks';
import { displayTitle, formatDate, parseTags, type SongEntry } from '../../lib/library';
import { patchSong } from '../../lib/actions';
import { songHref } from '../../lib/router';
import { StatusSelect } from '../common';
import { t } from '../../lib/i18n';
import { selected } from './state';

export function Detail({ path, song, tags }: { path: string; song: SongEntry; tags: string[] }) {
  const set = (patch: Partial<SongEntry>) => patchSong(path, patch);
  const val = (e: Event) => (e.target as HTMLInputElement | HTMLTextAreaElement).value;
  const L = t().library;
  const headRef = useRef<HTMLHeadingElement>(null);
  // Keyboard users land in the panel; Esc closes it and goes back to the row's edit button.
  useEffect(() => headRef.current?.focus({ preventScroll: true }), []);
  const close = () => {
    selected.value = null;
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-edit="${CSS.escape(path)}"]`)?.focus());
  };
  return (
    <aside class="detail" aria-label={L.detailsLabel} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div class="detail-head">
        <h2 tabIndex={-1} ref={headRef}>
          {displayTitle(path, song)}
        </h2>
        <button class="icon" onClick={close} title={L.close} aria-label={L.close}>
          <span aria-hidden="true">✕</span>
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

/** "2026-12-04" as local midnight; new Date(string) would read it as UTC (a day early west of UTC). */
export function localDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}
