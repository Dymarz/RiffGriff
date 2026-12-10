// Switch between notation + tab, notation only and tab only (stringed tracks). One choice for all songs.
import type { TabPlayer } from '../../lib/player';
import { NOTATION_VIEWS, type NotationView, saveNotationView } from '../../lib/notationView';
import { t } from '../../lib/i18n';

function set(p: TabPlayer, v: NotationView) {
  saveNotationView(v);
  p.setNotationView(v);
}

/** Three buttons side by side (computer: song head, next to the sound menu). */
export function NotationViewSwitch({ p }: { p: TabPlayer }) {
  if (!p.hasStrings.value) return null;
  const L = t().song;
  const view = p.notationView.value;
  return (
    <div class="segmented notation-view" role="group" aria-label={L.notationView} title={L.notationViewTitle}>
      {NOTATION_VIEWS.map((v) => (
        <button key={v} class={v === view ? 'active' : ''} aria-pressed={v === view} onClick={() => set(p, v)}>
          {L.notationViews[v]}
        </button>
      ))}
    </div>
  );
}

/** A labelled select, like capo and guitar in the phone drawer. */
export function NotationViewSelect({ p }: { p: TabPlayer }) {
  if (!p.hasStrings.value) return null;
  const L = t().song;
  return (
    <label class="sound-select notation-view-select" title={L.notationViewTitle}>
      <span class="muted">{L.notationView}</span>
      <select value={p.notationView.value} onChange={(e) => set(p, (e.target as HTMLSelectElement).value as NotationView)}>
        {NOTATION_VIEWS.map((v) => (
          <option key={v} value={v}>
            {L.notationViews[v]}
          </option>
        ))}
      </select>
    </label>
  );
}
