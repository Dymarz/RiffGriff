// Bar checking in the editor (key K): a strip above the score with one cell per bar (checked, doesn't add up,
// current), "bar is right" (Enter) that ticks the bar and moves on to the next unchecked one, and jumps to the next
// unchecked bar or the next bar that doesn't add up. Checked bars are stored per song (`checkedBars`).
import { useEffect, useState } from 'preact/hooks';
import { checkedIn, markBar, nextOf, nextUnchecked } from '../../lib/barcheck';
import { moveBars } from '../../lib/barmap';
import type { EditorSession } from '../../lib/editor';
import type { LibraryKey } from '../../lib/library';
import { library } from '../../lib/store';
import { patchSong } from '../../lib/actions';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';

export interface BarCheck {
  on: boolean;
  toggle: () => void;
  /** The selected bar is right: tick it and go to the next unchecked bar. */
  ok: () => void;
  /** Take the tick off the selected bar. */
  notOk: () => void;
  nextUnchecked: () => void;
  nextProblem: () => void;
  checked: ReadonlySet<number>;
  total: number;
}

export function useBarCheck(path: LibraryKey, s: EditorSession | null): BarCheck {
  const song = library.value.songs[path];
  const [on, setOn] = useState(() => (song?.checkedBars?.length ?? 0) > 0);
  void s?.revision.value;
  const total = s?.score?.masterBars.length ?? 0;
  // While bars moved and the file isn't saved, the ticks follow them here; the library gets them on saving.
  const map = s?.barMap() ?? null;
  const pending = s?.pendingTickBars() ?? null;
  const stored = map && song?.checkedBars ? moveBars(song.checkedBars, map, true) : song?.checkedBars;
  const checked = checkedIn(pending ?? stored, total);
  const key = [...checked].join(',');

  useEffect(() => {
    s?.setChecking(on, checked);
  }, [s, on, key]);

  const current = () => s?.selection.value?.bar ?? null;
  const store = (list: number[]) => (map || pending ? s!.setPendingTicks(list) : patchSong(path, { checkedBars: list }));
  return {
    on,
    checked,
    total,
    toggle: () => setOn((v) => !v),
    ok: () => {
      const bar = current();
      if (!s || bar === null) return;
      const list = markBar([...checked], bar, true);
      store(list);
      const next = nextUnchecked(total, new Set(list), bar);
      if (next === null) showToast(t().editor.check.allDone);
      else s.goToBar(next);
    },
    notOk: () => {
      const bar = current();
      if (bar !== null) store(markBar([...checked], bar, false));
    },
    nextUnchecked: () => {
      const bar = current();
      const next = nextUnchecked(total, checked, bar ?? -1);
      if (next !== null) s?.goToBar(next);
    },
    nextProblem: () => {
      const problems = s?.problems.value ?? [];
      const next = nextOf(
        problems.map((p) => p.bar),
        current() ?? -1,
      );
      const p = problems.find((x) => x.bar === next);
      if (p) s?.goToBar(p.bar, p.voice);
    },
  };
}

export function CheckStrip({ s, c }: { s: EditorSession; c: BarCheck }) {
  const L = t().editor.check;
  const bar = s.selection.value?.bar ?? -1;
  const problems = new Set(s.problems.value.map((p) => p.bar));
  const done = c.checked.has(bar);
  return (
    <div class="edit-check" role="region" aria-label={L.title}>
      <div class="edit-check-head">
        <span>
          <strong>{L.progress(c.checked.size, c.total)}</strong>
          {problems.has(bar) && <span class="edit-check-warn"> · {L.barProblem}</span>}
        </span>
        <span class="edit-check-actions">
          {done ? (
            <button onClick={c.notOk} title={L.notOkTitle}>
              {L.notOk}
            </button>
          ) : (
            <button class="primary" onClick={c.ok} disabled={bar < 0} title={L.okTitle}>
              ✓ {L.ok}
            </button>
          )}
          <button onClick={c.nextUnchecked} disabled={c.checked.size >= c.total}>
            {L.nextUnchecked}
          </button>
          <button onClick={c.nextProblem} disabled={problems.size === 0}>
            {L.nextProblem}
          </button>
        </span>
      </div>
      <div class="edit-check-bars">
        {Array.from({ length: c.total }, (_, i) => (
          <button
            key={i}
            class={`${c.checked.has(i) ? 'ok' : ''} ${problems.has(i) ? 'bad' : ''} ${i === bar ? 'current' : ''}`}
            title={L.cell(i + 1, c.checked.has(i), problems.has(i))}
            aria-label={L.cell(i + 1, c.checked.has(i), problems.has(i))}
            aria-current={i === bar ? 'true' : undefined}
            onClick={() => s.goToBar(i)}
          />
        ))}
      </div>
    </div>
  );
}
