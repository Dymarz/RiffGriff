// The notes sounding at the selected spot, in the side panel: every note of the selected beat and of the other voices'
// beats that start with it, highest first. Click one to select it, × removes it, "+ Note" adds one (the next letter
// typed). The selected note shows the strings it could be played on, to fix the tab.
import type { EditorSession } from '../../lib/editor';
import { DURATIONS, type NoteRef, beatAt, deleteAt, keyAt, moveToString, noteAt, pitchName, pitchOf, refOfBeat, refOfNote, stringChoices } from '../../lib/edit';
import { t } from '../../lib/i18n';
import { MAX_VOICES } from '../../lib/voices';
import { voiceAction } from './voiceAction';
import type * as alphaTab from '@coderline/alphatab';

interface Row {
  ref: NoteRef;
  beat: alphaTab.model.Beat;
  note: alphaTab.model.Note | null;
}

/** "Quarter", "Half dotted", "1/32": a beat's length as the panel says it. */
export function lengthName(beat: alphaTab.model.Beat): string {
  const L = t().editor;
  const d = DURATIONS.indexOf(beat.duration as (typeof DURATIONS)[number]);
  return `${d >= 0 ? L.durations[d] : `1/${beat.duration}`}${beat.dots ? ` ${L.dot.toLowerCase()}` : ''}`;
}

const same = (a: NoteRef, b: NoteRef) => a.voice === b.voice && a.beat === b.beat && a.note === b.note && a.bar === b.bar;

export function BeatNotes({ s }: { s: EditorSession }) {
  const L = t().editor;
  const score = s.score;
  const sel = s.selection.value;
  const beat = score && sel ? beatAt(score, sel) : null;
  if (!score || !sel || !beat) return <p class="muted">{L.noSelection}</p>;
  const bar = beat.voice.bar;
  const staff = bar.staff;
  const key = keyAt(score, sel.bar);

  const rows: Row[] = [];
  for (const v of bar.voices) {
    for (const b of v.beats) {
      if (b.isEmpty || b.displayStart !== beat.displayStart) continue;
      if (b.notes.length) b.notes.forEach((n) => rows.push({ ref: refOfNote(n), beat: b, note: n }));
      else rows.push({ ref: refOfBeat(b, -1), beat: b, note: null });
    }
  }
  rows.sort((a, b) => (b.note ? pitchOf(b.note) : -1) - (a.note ? pitchOf(a.note) : -1));
  const voices = new Set(rows.map((r) => r.ref.voice)).size > 1 || sel.voice > 0;

  /** Written octave (guitar music is written an octave above the sound). */
  const octave = (n: alphaTab.model.Note) => Math.floor((pitchOf(n) - staff.displayTranspositionPitch) / 12) - 1;
  const remove = (r: Row) => s.apply((sc) => (beatAt(sc, r.ref) ? deleteAt(sc, r.ref) : false));
  const toString = (r: Row, string: number) =>
    s.apply((sc) => {
      const n = noteAt(sc, r.ref);
      return n && moveToString(n, string) ? refOfNote(n) : false;
    });
  const adding = s.addNext.value;

  return (
    <div class="beat-notes">
      <ul>
        {rows.map((r) => {
          const on = same(r.ref, sel);
          const choices = on && r.note ? stringChoices(r.note) : [];
          return (
            <li key={`${r.ref.voice}:${r.ref.beat}:${r.ref.note}`} class={on ? 'on' : ''}>
              <button class="beat-note" onClick={() => s.select(r.ref)} aria-current={on ? 'true' : undefined}>
                <strong>
                  {r.note ? L.noteName(pitchName(pitchOf(r.note), key)) : L.rest}
                  {r.note && <sub>{octave(r.note)}</sub>}
                </strong>
                <span class="muted">
                  {lengthName(r.beat)}
                  {voices && ` · ${L.voice(r.ref.voice + 1)}`}
                </span>
              </button>
              {r.note && (
                <button class="icon beat-note-x" title={L.removeNote} aria-label={L.removeNote} onClick={() => remove(r)}>
                  ×
                </button>
              )}
              {on && r.note && (r.beat.notes.length > 1 || r.ref.voice > 0) && (
                <div class="note-actions">
                  <button class="link" title={L.toVoiceTitle} onClick={() => voiceAction(s, 'move')}>
                    → {L.voice((r.ref.voice + 1) % MAX_VOICES + 1)}
                  </button>
                </div>
              )}
              {choices.length > 1 && (
                <div class="string-choices" role="group" aria-label={L.strings}>
                  <span class="muted small">{L.stringsLabel}</span>
                  {choices.map((c) => {
                    const cur = c.string === r.note!.string;
                    const nr = staff.tuning.length - c.string + 1; // musicians count from the highest string
                    return (
                      <button
                        key={c.string}
                        class={cur ? 'active' : ''}
                        aria-pressed={cur}
                        title={L.stringTitle(nr, c.fret)}
                        onClick={() => !cur && toString(r, c.string)}
                      >
                        {L.stringShort(nr, c.fret)}
                      </button>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {beat.notes.length > 0 && (
        <p class="beat-add">
          <button class={adding ? 'active' : ''} aria-pressed={adding} title={L.addNoteTitle} onClick={() => (s.addNext.value = !adding)}>
            + {L.addNote}
          </button>
          <span class="muted small">{adding ? L.addNoteNow : L.addNoteHint}</span>
        </p>
      )}
    </div>
  );
}
