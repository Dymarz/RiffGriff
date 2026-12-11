// The editor's side panel: what is selected (a note or marked bars), what can be done with its bars, bars that don't
// add up (with a jump to them), and the keys (foldable). It folds to a slim rail like the player's side panel (kept per
// device).
import { useState } from 'preact/hooks';
import { type EditorSession, barClipboard } from '../../lib/editor';
import type { EditAction } from '../../lib/editkeys';
import { DURATIONS, beatAt, keyAt, noteAt, pitchName, pitchOf, refOfBeat } from '../../lib/edit';
import { t } from '../../lib/i18n';
import { PanelIcon } from '../song/SidePanel';

/** 4.5 → "4½", 0.5 → "½", 3 → "3": lengths in quarter notes as people say them. */
export function beats(n: number): string {
  const whole = Math.floor(n);
  const frac = ({ 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' } as Record<number, string>)[n - whole];
  if (frac === undefined) return String(Math.round(n * 100) / 100);
  return `${whole || !frac ? whole : ''}${frac}`;
}

/** Open or folded key list, per device. */
const KEYS_KEY = 'riffgriff.editKeys';

export function EditorPanel({ s, onFold, run }: { s: EditorSession; onFold: () => void; run: (a: EditAction) => void }) {
  const L = t().editor;
  void s.revision.value;
  const score = s.score;
  const sel = s.selection.value;
  const beat = score && sel ? beatAt(score, sel) : null;
  const note = score && sel ? noteAt(score, sel) : null;
  const d = beat ? DURATIONS.indexOf(beat.duration as (typeof DURATIONS)[number]) : -1;
  const length = beat ? `${d >= 0 ? L.durations[d] : `1/${beat.duration}`}${beat.dots ? ` ${L.dot.toLowerCase()}` : ''}` : '';
  const problems = s.problems.value;
  const range = s.range.value;
  const [keysOpen, setKeysOpen] = useState(() => localStorage.getItem(KEYS_KEY) !== 'folded');

  const jump = (bar: number, voice: number) => {
    const b = score?.tracks[s.trackIndex.value]?.staves[0]?.bars[bar]?.voices[voice]?.beats[0];
    if (b) s.select(refOfBeat(b, b.notes.length ? 0 : -1));
  };

  return (
    <aside class="edit-panel">
      <section>
        <div class="edit-panel-head">
          <h2>{L.selected}</h2>
          <button class="icon" onClick={onFold} aria-label={t().song.panelHide} title={t().song.panelHide}>
            <PanelIcon />
          </button>
        </div>
        {range ? (
          <p class="edit-note edit-note-bars">
            <strong>{L.bars.range(range.from + 1, range.to + 1)}</strong>
            <span class="muted">{L.bars.marked(range.to - range.from + 1)}</span>
          </p>
        ) : !beat || !sel || !score ? (
          <p class="muted">{L.noSelection}</p>
        ) : (
          <>
            <p class="edit-note">
              <strong>{note ? L.noteName(pitchName(pitchOf(note), keyAt(score, sel.bar))) : L.rest}</strong>
              <span class="muted">
                {length} · {L.voice(sel.voice + 1)}
              </span>
            </p>
            {note?.isStringed && <p class="muted small">{L.stringFret(beat.voice.bar.staff.tuning.length - note.string + 1, note.fret)}</p>}
          </>
        )}
      </section>
      {sel && score && <BarTools s={s} run={run} />}
      <section>
        <h2>{L.hints}</h2>
        {problems.length === 0 ? (
          <p class="muted">{L.allGood}</p>
        ) : (
          <ul class="edit-problems">
            {problems.map((p) => (
              <li key={`${p.bar}:${p.voice}`}>
                <span>{L.barProblem(p.bar + 1, p.voice + 1, beats(p.got), beats(p.expected))}</span>
                <button class="small" onClick={() => jump(p.bar, p.voice)}>
                  {L.jump}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <details
        class="edit-keys-box"
        open={keysOpen}
        onToggle={(e) => {
          const open = (e.currentTarget as HTMLDetailsElement).open;
          setKeysOpen(open);
          localStorage.setItem(KEYS_KEY, open ? 'open' : 'folded');
        }}
      >
        <summary>
          <h2>{L.keys}</h2>
        </summary>
        <dl class="edit-keys">
          {L.keyList.map(([k, what]) => (
            <div key={k}>
              <dt>
                <kbd>{k}</kbd>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
        <p class="muted small">{L.lossNote}</p>
      </details>
    </aside>
  );
}

/** What can be done with the marked bars (or the selected note's bar): copy, paste, insert, delete. */
function BarTools({ s, run }: { s: EditorSession; run: (a: EditAction) => void }) {
  const L = t().editor.bars;
  const bars = s.marked();
  const clip = barClipboard.value;
  if (!bars) return null;
  const n = clip?.masterBars.length ?? 0;
  const tool = (a: EditAction, label: string, title: string, cls = '', disabled = false) => (
    <button class={cls} title={title} disabled={disabled} onClick={() => run(a)}>
      {label}
    </button>
  );
  return (
    <section class="edit-bars">
      {!s.range.value && <h2>{L.one(bars.from + 1)}</h2>}
      <div class="edit-bar-tools">
        {tool('copy', L.copy, L.copyTitle)}
        {tool('cut', L.cut, L.cutTitle)}
        {tool('paste', L.paste, n ? L.pasteTitle(n, bars.to + 1) : L.nothingCopied, '', !n)}
        {tool('deleteBars', L.remove, L.removeTitle, 'danger')}
        {tool('barBefore', `+ ${L.before}`, L.beforeTitle)}
        {tool('barAfter', `+ ${L.after}`, L.afterTitle)}
      </div>
      <p class="muted small">
        {n > 0 ? (
          <>
            {L.clip(n)} ·{' '}
            <button class="link" title={L.overwriteTitle(bars.from + 1)} onClick={() => run('overwrite')}>
              {L.overwrite}
            </button>
          </>
        ) : (
          !s.range.value && L.markHint
        )}
      </p>
    </section>
  );
}

/** The folded panel: a rail with the unfold button and, if there are any, the number of bars that don't add up. */
export function EditorRail({ s, onOpen }: { s: EditorSession; onOpen: () => void }) {
  const L = t().editor;
  const n = s.problems.value.length;
  return (
    <aside class="panel-rail" aria-label={t().song.panelShow}>
      <button class="icon" onClick={onOpen} aria-label={t().song.panelShow} title={t().song.panelShow}>
        <PanelIcon />
      </button>
      {n > 0 && (
        <button class="icon rail-entry edit-rail-bad" onClick={onOpen} aria-label={L.hints} title={L.hints}>
          !<span class="count">{n}</span>
        </button>
      )}
    </aside>
  );
}
