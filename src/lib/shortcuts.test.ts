import { describe, expect, it } from 'vitest';
import { shortcutKey, type KeyLike } from './shortcuts';

/** A fake element that "is inside" the given selectors' first matching kind. */
const el = (kind: 'field' | 'button' | 'body') => ({
  closest: (sel: string) => (kind === 'field' && sel.includes('input')) || (kind === 'button' && sel.includes('button')) ? {} : null,
});
const key = (k: string, target: unknown = el('body'), mods: Partial<KeyLike> = {}): KeyLike => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  target: target as EventTarget,
  ...mods,
});

describe('shortcutKey', () => {
  it('lower-cases letters and keeps named keys', () => {
    expect(shortcutKey(key('L'))).toBe('l');
    expect(shortcutKey(key('+'))).toBe('+');
    expect(shortcutKey(key('Escape'))).toBe('Escape');
    expect(shortcutKey(key(' '))).toBe(' ');
  });

  it('ignores typing in fields and keys with modifiers', () => {
    expect(shortcutKey(key('l', el('field')))).toBeNull();
    expect(shortcutKey(key(' ', el('field')))).toBeNull();
    expect(shortcutKey(key('c', el('body'), { ctrlKey: true }))).toBeNull();
    expect(shortcutKey(key('c', el('body'), { metaKey: true }))).toBeNull();
    expect(shortcutKey(key('l', el('body'), { altKey: true }))).toBeNull();
  });

  it('leaves Space on a focused button to the button, other keys still work there', () => {
    expect(shortcutKey(key(' ', el('button')))).toBeNull();
    expect(shortcutKey(key('l', el('button')))).toBe('l');
  });

  it('works without a target element', () => {
    expect(shortcutKey(key('m', null))).toBe('m');
  });
});
