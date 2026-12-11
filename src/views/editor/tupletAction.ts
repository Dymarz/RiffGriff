// Tuplets on the selected notes: the marked ones (Shift + arrows, one bar), else the selected note's tuplet group, else
// the selected note and the ones after it.
import type { EditorSession } from '../../lib/editor';
import { beatAt } from '../../lib/edit';
import { dissolveTuplet, makeTuplet, tupletBeats } from '../../lib/tuplets';

/** The tuplet size of the selected notes (their first beat), or null if they are plain. */
export function currentTuplet(s: EditorSession): number | null {
  const sel = s.selection.value;
  const beat = s.score && sel ? beatAt(s.score, sel) : null;
  const marked = s.markedBeats();
  const first = marked && beat ? beat.voice.beats[marked.from] : beat;
  return first?.hasTuplet ? first.tupletNumerator : null;
}

/** `n`: make an n-tuplet (the same n again: plain again); 'toggle': a triplet, or plain if it is one. */
export function tupletAction(s: EditorSession, n: number | 'toggle') {
  const now = currentTuplet(s);
  const size = n === 'toggle' ? (now ? null : 3) : now === n ? null : n;
  const marked = s.markedBeats();
  s.changeMarks((score) => {
    const sel = s.selection.value;
    const beat = sel && beatAt(score, sel);
    if (!beat) return false;
    const voice = beat.voice;
    const beats = marked ? tupletBeats(voice, marked.from, marked.to, 0) : tupletBeats(voice, beat.index, null, size ?? 3);
    if (size === null) return dissolveTuplet(beats);
    // Another size: plain first (the time it had), then the new one.
    if (beats.some((b) => b.hasTuplet)) dissolveTuplet(beats);
    return makeTuplet(beats, size);
  });
}
