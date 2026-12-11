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
  | { letter: string }
  | { duration: number };

const FIELDS = 'input, textarea, select, [contenteditable]';

/**
 * The editor action for a key press, or null. ↑/↓ step through the key's scale, with Shift by a semitone;
 * A–G set the note's letter (H too, the German name of B); 1–5 whole … sixteenth; Ctrl/Cmd+Z, +Y (or +Shift+Z) and +S undo, redo and save.
 * Nothing while typing in a field; Alt combinations stay with the browser.
 */
export function editAction(e: KeyLike & { shiftKey: boolean }): EditAction | null {
  const target = e.target as Element | null;
  if (typeof target?.closest === 'function' && target.closest(FIELDS)) return null;
  if (e.altKey) return null;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (e.ctrlKey || e.metaKey) {
    if (k === 'z') return e.shiftKey ? 'redo' : 'undo';
    if (k === 'y') return 'redo';
    if (k === 's') return 'save';
    return null;
  }
  switch (k) {
    case 'ArrowLeft':
      return 'prev';
    case 'ArrowRight':
      return 'next';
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
  }
  if (/^[a-g]$/.test(k)) return { letter: k.toUpperCase() };
  if (k === 'h') return { letter: 'B' };
  if (/^[1-5]$/.test(k)) return { duration: Number(k) - 1 };
  return null;
}
