// Changes inside the piece, in the panel's bar section: time signature, tempo and key from the selected bar on, up to
// the next change. A value this bar changes is marked and has ✕ to take the change away. Bar 1 is the "Piece" section.
import type * as alphaTab from '@coderline/alphatab';
import type { Edit, EditorSession } from '../../lib/editor';
import { MAX_TEMPO, METERS, MIN_TEMPO, changesAt, removeChange, setKey, setMeter, setTempo, tempoAt } from '../../lib/newscore';
import { t } from '../../lib/i18n';
import { NumberField } from './PieceTools';

export function BarChanges({ s, bar }: { s: EditorSession; bar: number }) {
  const L = t().editor.bars;
  const P = t().newPiece;
  void s.revision.value;
  const score = s.score;
  const track = s.trackIndex.value;
  if (!score || bar <= 0 || !score.masterBars[bar]) return null;
  const mb = score.masterBars[bar];
  const meter: [number, number] = [mb.timeSignatureNumerator, mb.timeSignatureDenominator];
  const key = (score.tracks[track]?.staves[0]?.bars[bar]?.keySignature as number) ?? 0;
  const tempo = tempoAt(score, bar);
  const changed = changesAt(score, bar, track);
  const meters = METERS.some(([a, b]) => a === meter[0] && b === meter[1]) ? METERS : [meter, ...METERS];

  const change = (fn: (sc: alphaTab.model.Score) => void) => {
    const edit: Edit = (sc, sel) => (fn(sc), sel);
    s.apply(edit);
  };
  const remove = (what: 'meter' | 'key' | 'tempo') =>
    changed[what] ? (
      <button class="icon edit-change-remove" title={L.removeChange} aria-label={L.removeChange} onClick={() => change((sc) => removeChange(sc, bar, what))}>
        ×
      </button>
    ) : (
      <span class="edit-change-remove" />
    );

  return (
    <div class="edit-piece-fields edit-bar-changes">
      <h3 title={L.fromBarHint}>{L.fromBar(bar + 1)}</h3>
      <div class={`edit-change ${changed.meter ? 'changed' : ''}`}>
        <label>
          <span>{P.meter}</span>
          <select
            value={meter.join('/')}
            onChange={(e) => {
              const [a, b] = (e.target as HTMLSelectElement).value.split('/').map(Number);
              change((sc) => setMeter(sc, a, b, bar));
            }}
          >
            {meters.map(([a, b]) => (
              <option value={`${a}/${b}`}>{`${a}/${b}`}</option>
            ))}
          </select>
        </label>
        {remove('meter')}
      </div>
      <div class={`edit-change ${changed.tempo ? 'changed' : ''}`}>
        <NumberField label={P.tempo} value={tempo} min={MIN_TEMPO} max={MAX_TEMPO} onCommit={(v) => change((sc) => setTempo(sc, v, bar))} />
        {remove('tempo')}
      </div>
      <div class={`edit-change ${changed.key ? 'changed' : ''}`}>
        <label>
          <span>{P.key}</span>
          <select value={key} onChange={(e) => change((sc) => setKey(sc, Number((e.target as HTMLSelectElement).value), bar))}>
            {Array.from({ length: 15 }, (_, i) => i - 7).map((k) => (
              <option value={k}>{P.keyName(k)}</option>
            ))}
          </select>
        </label>
        {remove('key')}
      </div>
    </div>
  );
}
