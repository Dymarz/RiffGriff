// The panel's tuplet row under the selected notes: 3 (triplet), 5, 6, 7; the active one again makes them plain.
import type { EditorSession } from '../../lib/editor';
import { t } from '../../lib/i18n';
import { TUPLETS } from '../../lib/tuplets';
import { currentTuplet, tupletAction } from './tupletAction';

export function TupletRow({ s }: { s: EditorSession }) {
  const L = t().editor.tuplets;
  void s.revision.value;
  const now = currentTuplet(s);
  return (
    <div class="edit-tuplets">
      <span class="muted small" title={L.labelTitle}>
        {L.label}
      </span>
      <div class="string-choices" role="group" aria-label={L.label}>
        {TUPLETS.map((n) => (
          <button
            key={n}
            class={now === n ? 'active' : ''}
            aria-pressed={now === n}
            title={now === n ? L.plainTitle : L.title(n)}
            onClick={() => tupletAction(s, n)}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
