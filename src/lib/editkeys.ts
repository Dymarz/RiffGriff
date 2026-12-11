// Keys of the notation editor. Pure, so the mapping is unit-tested; Editor.tsx listens and runs the action.
import type { KeyLike } from './shortcuts';

export type EditAction =
  | 'prev'
  | 'next'
  | 'up'
  | 'down'
  | 'semiUp'
  | 'semiDown'
  | 'dot'
  | 'delete'
  | 'insert'
  | 'undo'
  | 'redo'
  | 'save'
  | 'input'
  | 'original'
  | 'zoomIn'
  | 'zoomOut'
  | 'check'
  | 'barOk'
  | 'barNotOk'
  | 'escape'
  | 'extendPrev'
  | 'extendNext'
  | 'extendBarPrev'
  | 'extendBarNext'
  | 'copy'
  | 'cut'
  | 'paste'
  | 'overwrite'
  | 'deleteBars'
  | 'barBefore'
  | 'barAfter'
  | 'octaveUp'
  | 'octaveDown'
  | 'nextString'
  | 'switchVoice'
  | 'noteToVoice'
  | 'tuplet'
  | 'tie'
  | 'slur'
  | { letter: string; add: boolean }
  | { duration: number };

const FIELDS = 'input, textarea, select, [contenteditable]';

/**
 * The editor action for a key press, or null. ↑/↓ step through the key's scale, with Shift by a semitone;
 * A–G set the note's letter (H too, the German name of B; with Shift: add it to the chord); N switches note input
 * on and off, O the original beside the score, K bar checking (Enter: bar is right, Shift+Enter: not
 * checked after all), Esc leaves it; 1–5 whole … sixteenth; Ctrl/Cmd+Z, +Y (or +Shift+Z) and +S undo, redo and save.
 * Bars: Shift+←/→ marks beat by beat (with Ctrl bar by bar); Ctrl+C, +X, +V copy, cut and paste after the marked
 * bars, Ctrl+Shift+V writes over them; Ctrl+Delete deletes them, Ctrl+Insert adds an empty bar after (with Shift: before).
 * Ctrl+↑/↓ move the note an octave, S plays it on the next string that has it. V goes to the other voice at the same
 * time (to write there), Shift+V moves the selected note into the other voice. T makes the selected (or marked) notes
 * a triplet or plain again; in note input it switches typing triplets on and off. L ties the note to the next one,
 * Shift+L puts a slur over the marked notes (or this one and the next).
 * Nothing while typing in a field; Alt combinations stay with the browser.
 */
export function editAction(e: KeyLike & { shiftKey: boolean }): EditAction | null {
  const target = e.target as Element | null;
  if (typeof target?.closest === 'function' && target.closest(FIELDS)) return null;
  if (e.altKey) return null;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  // Enter on a focused button presses the button.
  if (k === 'Enter') return typeof target?.closest === 'function' && target.closest('button, a') ? null : e.shiftKey ? 'barNotOk' : 'barOk';
  if (e.ctrlKey || e.metaKey) {
    if (k === 'ArrowUp' || k === 'ArrowDown') return e.shiftKey ? null : k === 'ArrowUp' ? 'octaveUp' : 'octaveDown';
    if (k === 'ArrowLeft' || k === 'ArrowRight') return e.shiftKey ? (k === 'ArrowLeft' ? 'extendBarPrev' : 'extendBarNext') : null;
    if (k === 'c') return 'copy';
    if (k === 'x') return 'cut';
    if (k === 'v') return e.shiftKey ? 'overwrite' : 'paste';
    if (k === 'Delete' || k === 'Backspace') return 'deleteBars';
    if (k === 'Insert') return e.shiftKey ? 'barBefore' : 'barAfter';
    if (k === 'z') return e.shiftKey ? 'redo' : 'undo';
    if (k === 'y') return 'redo';
    if (k === 's') return 'save';
    return null;
  }
  switch (k) {
    case 'ArrowLeft':
      return e.shiftKey ? 'extendPrev' : 'prev';
    case 'ArrowRight':
      return e.shiftKey ? 'extendNext' : 'next';
    case 'ArrowUp':
      return e.shiftKey ? 'semiUp' : 'up';
    case 'ArrowDown':
      return e.shiftKey ? 'semiDown' : 'down';
    case '.':
      return 'dot';
    case 'Delete':
    case 'Backspace':
      return 'delete';
    case 'Insert':
      return 'insert';
    case '+':
      return 'zoomIn';
    case '-':
      return 'zoomOut';
    case 'Escape':
      return 'escape';
    case 'n':
      return 'input';
    case 'o':
      return 'original';
    case 'k':
      return 'check';
    case 's':
      return 'nextString';
    case 'v':
      return e.shiftKey ? 'noteToVoice' : 'switchVoice';
    case 't':
      return 'tuplet';
    case 'l':
      return e.shiftKey ? 'slur' : 'tie';
  }
  if (/^[a-g]$/.test(k)) return { letter: k.toUpperCase(), add: e.shiftKey };
  if (k === 'h') return { letter: 'B', add: e.shiftKey };
  if (/^[1-5]$/.test(k)) return { duration: Number(k) - 1 };
  return null;
}
