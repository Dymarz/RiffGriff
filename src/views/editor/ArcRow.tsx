// The panel's row for ties and slurs under the selected notes.
import type { EditorSession } from '../../lib/editor';
import { t } from '../../lib/i18n';
import { arcAction, arcState } from './arcAction';

export function ArcRow({ s }: { s: EditorSession }) {
  const L = t().editor.arcs;
  void s.revision.value;
  void s.anchor.value;
  const { tie, slur, canTie } = arcState(s);
  return (
    <div class="edit-tuplets">
      <span class="muted small">{L.label}</span>
      <div class="string-choices" role="group" aria-label={L.label}>
        <button class={tie ? 'active' : ''} aria-pressed={tie} disabled={!canTie} title={L.tieTitle} onClick={() => arcAction(s, 'tie')}>
          {L.tie}
        </button>
        <button class={slur ? 'active' : ''} aria-pressed={slur} title={L.slurTitle} onClick={() => arcAction(s, 'slur')}>
          {L.slur}
        </button>
      </div>
    </div>
  );
}
