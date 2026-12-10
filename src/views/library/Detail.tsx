// The detail panel of one entry: title, artist, tags, status, source, notes.
import { useEffect, useRef, useState } from 'preact/hooks';
import { STATUSES, displayTitle, formatDate, parseTags, statusLabel, type SongEntry } from '../../lib/library';
import { patchSong, setStatus } from '../../lib/actions';
import { PHONE, useMedia } from '../hooks';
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
  const phone = useMedia(PHONE);
  const [edit, setEdit] = useState(false);
  const head = (
    <div class="detail-head">
      <h2 tabIndex={-1} ref={headRef}>
        {displayTitle(path, song)}
      </h2>
      <button class="icon" onClick={close} title={L.close} aria-label={L.close}>
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
  // Phone: open, status in one tap and a short summary; the form only behind "Edit".
  if (phone && !edit) {
    const facts: [string, string][] = [
      [L.artist, song.artist ?? ''],
      [L.tags, song.tags.join(', ')],
      [L.source, song.source],
    ];
    return (
      <>
        <div class="detail-dim" onClick={close} aria-hidden="true" />
        <aside class="detail detail-compact" aria-label={L.detailsLabel} onKeyDown={(e) => e.key === 'Escape' && close()}>
          {head}
          <a class="primary button" href={songHref(path)}>
            {L.openPractice}
          </a>
          <div class="chips status-chips" role="group" aria-label={t().statusLabel}>
            {STATUSES.map((s) => (
              <button key={s} class={`status-${s} ${song.status === s ? 'active' : ''}`} aria-pressed={song.status === s} onClick={() => setStatus(path, s)}>
                <span class="status-dot" aria-hidden="true" />
                {statusLabel(s)}
              </button>
            ))}
          </div>
          <dl class="detail-facts">
            {facts
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          {song.notes && <p class="detail-notes">{song.notes}</p>}
          <button onClick={() => setEdit(true)}>{L.edit}</button>
        </aside>
      </>
    );
  }
  return (
    <>
      {phone && <div class="detail-dim" onClick={close} aria-hidden="true" />}
      <aside class="detail" aria-label={L.detailsLabel} onKeyDown={(e) => e.key === 'Escape' && close()}>
        {head}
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
    </>
  );
}

/** "2026-12-04" as local midnight; new Date(string) would read it as UTC (a day early west of UTC). */
export function localDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}
