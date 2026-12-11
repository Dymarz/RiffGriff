// The editor's side panel: what is selected, bars that don't add up (with a jump to them), and the keys.
import type { EditorSession } from '../../lib/editor';
import { DURATIONS, beatAt, keyAt, noteAt, pitchName, pitchOf, refOfBeat } from '../../lib/edit';
import { t } from '../../lib/i18n';

/** 4.5 → "4½", 0.5 → "½", 3 → "3": lengths in quarter notes as people say them. */
export function beats(n: number): string {
  const whole = Math.floor(n);
  const frac = ({ 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' } as Record<number, string>)[n - whole];
  if (frac === undefined) return String(Math.round(n * 100) / 100);
  return `${whole || !frac ? whole : ''}${frac}`;
}

export function EditorPanel({ s }: { s: EditorSession }) {
  const L = t().editor;
  void s.revision.value;
  const score = s.score;
  const sel = s.selection.value;
  const beat = score && sel ? beatAt(score, sel) : null;
  const note = score && sel ? noteAt(score, sel) : null;
  const d = beat ? DURATIONS.indexOf(beat.duration as (typeof DURATIONS)[number]) : -1;
  const length = beat ? `${d >= 0 ? L.durations[d] : `1/${beat.duration}`}${beat.dots ? ` ${L.dot.toLowerCase()}` : ''}` : '';
  const problems = s.problems.value;

  const jump = (bar: number, voice: number) => {
    const b = score?.tracks[s.trackIndex.value]?.staves[0]?.bars[bar]?.voices[voice]?.beats[0];
    if (b) s.select(refOfBeat(b, b.notes.length ? 0 : -1));
  };

  return (
    <aside class="edit-panel">
      <section>
        <h2>{L.selected}</h2>
        {!beat || !sel || !score ? (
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
      <section>
        <h2>{L.keys}</h2>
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
      </section>
    </aside>
  );
}
