// The panel's repeat section: repeat the marked bars (or the selected note's bar), how often, voltas for the bars at
// its end or right after it, take it away, and the order the bars are played in.
import { useMemo } from 'preact/hooks';
import type { EditorSession } from '../../lib/editor';
import { t } from '../../lib/i18n';
import { showToast } from '../../lib/toast';
import {
  orderText, playOrder, removeRepeat, repeatAt, repeats, setRepeat, setRepeatCount, toggleVolta, voltaRepeat, voltasOf,
  MAX_REPEAT,
} from '../../lib/repeats';

export function RepeatTools({ s }: { s: EditorSession }) {
  const L = t().editor.repeat;
  const rev = s.revision.value;
  const score = s.score;
  const bars = s.marked();
  const order = useMemo(() => (score && repeats(score).length ? orderText(playOrder(score)) : ''), [score, rev]);
  if (!score || !bars) return null;
  const r = repeatAt(score, bars.from);
  const v = voltaRepeat(score, bars.from, bars.to);
  const fits = r && bars.to <= r.voltasTo;
  const span = (a: number, b: number) => (a === b ? t().editor.bars.one(a + 1) : t().editor.bars.range(a + 1, b + 1));
  const marks = voltasOf(score, bars.from);

  const repeat = () => {
    if (!s.changeMarks((sc) => setRepeat(sc, bars.from, bars.to))) {
      const other = repeats(score).find((x) => x.from <= bars.to && bars.from <= x.voltasTo);
      showToast(other ? L.overlaps(span(other.from, other.voltasTo)) : L.cant, 'warn');
    }
  };

  return (
    <section class="edit-repeat">
      <h2>{L.title}</h2>
      {r && fits ? (
        <div class="edit-repeat-row">
          <span>
            {span(r.from, r.to)}
          </span>
          <span class="edit-count" role="group" aria-label={L.count}>
            <button class="icon" disabled={r.count <= 2} title={L.less} onClick={() => s.changeMarks((sc) => setRepeatCount(sc, r, r.count - 1))}>
              −
            </button>
            <strong title={L.countTitle(r.count)}>{r.count}×</strong>
            <button class="icon" disabled={r.count >= MAX_REPEAT} title={L.more} onClick={() => s.changeMarks((sc) => setRepeatCount(sc, r, r.count + 1))}>
              +
            </button>
          </span>
          <button class="link" title={L.removeTitle} onClick={() => s.changeMarks((sc) => (removeRepeat(sc, r), true))}>
            {L.remove}
          </button>
        </div>
      ) : (
        <div class="edit-bar-tools">
          <button title={L.repeatTitle} onClick={repeat}>
            {L.repeat(span(bars.from, bars.to))}
          </button>
        </div>
      )}
      {v && (
        <div class="edit-voltas">
          <span class="muted small">{L.volta}</span>
          <div class="string-choices" role="group" aria-label={L.volta}>
            {Array.from({ length: v.count }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                class={marks.includes(n) ? 'active' : ''}
                aria-pressed={marks.includes(n)}
                title={L.voltaTitle(n, span(bars.from, bars.to))}
                onClick={() => s.changeMarks((sc) => (toggleVolta(sc, bars.from, bars.to, n), true))}
              >
                {n}.
              </button>
            ))}
          </div>
        </div>
      )}
      {order && (
        <p class="muted small edit-order" title={L.orderTitle}>
          {L.order}: {order}
        </p>
      )}
    </section>
  );
}
