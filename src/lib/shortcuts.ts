// Single-key shortcuts of a view (Space, L, +, …). Pure, so the rules are unit-tested; views use them
// through `useShortcuts` (views/hooks.ts).

/** What a shortcut handler needs from a keydown event. */
export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: EventTarget | null;
}

const FIELDS = 'input, textarea, select, [contenteditable]';
const PRESSABLE = 'button, a, summary, [role="button"]';

/**
 * The shortcut a key press stands for, or null if it is none: typing in a field, a key with Ctrl/Cmd/Alt
 * (browser and system shortcuts), and Space on a focused button or link (it presses that button, keyboard
 * users rely on it). Letters are lower case, so L and l are the same shortcut.
 */
export function shortcutKey(e: KeyLike): string | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const target = e.target as Element | null;
  if (typeof target?.closest === 'function') {
    if (target.closest(FIELDS)) return null;
    if (e.key === ' ' && target.closest(PRESSABLE)) return null;
  }
  return e.key.length === 1 ? e.key.toLowerCase() : e.key;
}
