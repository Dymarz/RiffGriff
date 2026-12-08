// The library on a phone: entries grouped by status (Learning, Needs refresh, Wishlist, Mastered), one
// short row each. A tap opens the song; "⋯" opens its details (status, tags, notes) from the bottom.
import { displayTitle, formatRelativeDay, statusLabel, type SongEntry, type SongStats, type Status } from '../../lib/library';
import { songHref } from '../../lib/router';
import { t } from '../../lib/i18n';

type Row = { path: string; song: SongEntry; stats?: SongStats };

const GROUPS: Status[] = ['learning', 'refresh', 'wishlist', 'mastered'];

/** `rows` come sorted; each group keeps that order. */
export function PhoneList({ rows, selected, toggle }: { rows: Row[]; selected: string | null; toggle: (path: string) => void }) {
  const L = t().library;
  return (
    <div class="phone-list">
      {GROUPS.map((st) => {
        const group = rows.filter((r) => r.song.status === st);
        if (!group.length) return null;
        return (
          <section key={st} class="pl-group" aria-label={statusLabel(st)}>
            <h2 class="pl-head">
              <span class={`status-dot status-${st}`} aria-hidden="true" />
              {statusLabel(st)}
              <span class="muted">{group.length}</span>
            </h2>
            <ul>
              {group.map(({ path, song, stats }) => {
                const title = displayTitle(path, song);
                const sub = [song.artist, formatRelativeDay(stats?.lastPracticed ?? null)].filter(Boolean).join(' · ');
                return (
                  <li key={path} class={selected === path ? 'selected' : ''}>
                    <a href={songHref(path)} class="pl-main">
                      <span class="pl-title">{title}</span>
                      <span class="pl-sub">{sub}</span>
                    </a>
                    <button
                      data-edit={path}
                      class="icon pl-more"
                      aria-label={L.editDetails(title)}
                      aria-expanded={selected === path}
                      onClick={() => toggle(path)}
                    >
                      <span aria-hidden="true">⋯</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
