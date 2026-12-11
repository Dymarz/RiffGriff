// Ties and slurs on the selection: a tie from the selected note to the next beat; a slur over the marked notes, or
// from the selected note to the next one.
import type { EditorSession } from '../../lib/editor';
import { beatAt, noteAt } from '../../lib/edit';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { beatsBetween, isSlurred, slurPair, tiedTo, toggleSlur, toggleTie } from '../../lib/ties';

/** Whether the selected note is tied on, and whether a slur runs over the selection. */
export function arcState(s: EditorSession): { tie: boolean; slur: boolean; canTie: boolean } {
  const score = s.score;
  const sel = s.selection.value;
  if (!score || !sel) return { tie: false, slur: false, canTie: false };
  const note = noteAt(score, sel);
  const a = s.anchor.value;
  const beats = a && (a.bar !== sel.bar || a.beat !== sel.beat) ? beatsBetween(score, a, sel) : slurPair(score, sel);
  return { tie: !!note && !!tiedTo(note), slur: isSlurred(beats), canTie: !!note };
}

export function arcAction(s: EditorSession, what: 'tie' | 'slur') {
  const L = t().editor.arcs;
  const sel = s.selection.value;
  if (!s.score || !sel) return;
  if (what === 'tie') {
    if (!beatAt(s.score, sel)?.notes.length) return showToast(L.tieNeedsNote, 'warn');
    if (!s.apply((score, r) => toggleTie(score, r) ?? false)) showToast(L.cantTie, 'warn');
    return;
  }
  const a = s.anchor.value;
  const marked = !!a && (a.bar !== sel.bar || a.beat !== sel.beat);
  const ok = s.changeMarks((score) => toggleSlur(marked ? beatsBetween(score, a!, sel) : slurPair(score, sel)));
  if (!ok) showToast(L.cantSlur, 'warn');
}
