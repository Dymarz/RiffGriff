import { describe, expect, it } from 'vitest';
import { editAction } from './editkeys';

const key = (key: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }> = {}, target: EventTarget | null = null) =>
  editAction({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, target, ...mods });

describe('editAction', () => {
  it('moves and changes pitch with the arrows', () => {
    expect(key('ArrowRight')).toBe('next');
    expect(key('ArrowUp')).toBe('up');
    expect(key('ArrowDown', { shiftKey: true })).toBe('semiDown');
  });

  it('takes letters, lengths, dot, delete and insert', () => {
    expect(key('f')).toEqual({ letter: 'F', add: false });
    expect(key('C', { shiftKey: true })).toEqual({ letter: 'C', add: true });
    expect(key('h')).toEqual({ letter: 'B', add: false }); // German name of B
    expect(key('n')).toBe('input');
    expect(key('o')).toBe('original');
    expect(key('+')).toBe('zoomIn');
    expect(key('-')).toBe('zoomOut');
    expect(key('k')).toBe('check');
    expect(key('Enter')).toBe('barOk');
    expect(key('Enter', { shiftKey: true })).toBe('barNotOk');
    expect(key('Escape')).toBe('escape');
    expect(key('x')).toBeNull();
    expect(key('4')).toEqual({ duration: 3 });
    expect(key('6')).toBeNull();
    expect(key('.')).toBe('dot');
    expect(key('Backspace')).toBe('delete');
    expect(key('Insert')).toBe('insert');
  });

  it('undoes, redoes and saves with Ctrl or Cmd', () => {
    expect(key('z', { ctrlKey: true })).toBe('undo');
    expect(key('Z', { metaKey: true, shiftKey: true })).toBe('redo');
    expect(key('y', { ctrlKey: true })).toBe('redo');
    expect(key('s', { ctrlKey: true })).toBe('save');
    expect(key('v')).toBe('switchVoice');
    expect(key('V', { shiftKey: true })).toBe('noteToVoice');
    expect(key('ArrowUp', { altKey: true })).toBeNull();
  });

  it('marks and changes whole bars', () => {
    expect(key('ArrowRight', { shiftKey: true })).toBe('extendNext');
    expect(key('ArrowLeft', { shiftKey: true })).toBe('extendPrev');
    expect(key('ArrowRight', { shiftKey: true, ctrlKey: true })).toBe('extendBarNext');
    expect(key('ArrowLeft', { ctrlKey: true })).toBeNull();
    expect(key('c', { ctrlKey: true })).toBe('copy');
    expect(key('x', { metaKey: true })).toBe('cut');
    expect(key('v', { ctrlKey: true })).toBe('paste');
    expect(key('V', { ctrlKey: true, shiftKey: true })).toBe('overwrite');
    expect(key('Delete', { ctrlKey: true })).toBe('deleteBars');
    expect(key('Insert', { ctrlKey: true })).toBe('barAfter');
    expect(key('Insert', { ctrlKey: true, shiftKey: true })).toBe('barBefore');
  });

  it('moves a note an octave or to another string', () => {
    expect(key('ArrowUp', { ctrlKey: true })).toBe('octaveUp');
    expect(key('ArrowDown', { metaKey: true })).toBe('octaveDown');
    expect(key('s')).toBe('nextString');
    expect(key('s', { ctrlKey: true })).toBe('save');
    expect(key('v')).toBe('switchVoice');
    expect(key('t')).toBe('tuplet');
    expect(key('l')).toBe('tie');
    expect(key('L', { shiftKey: true })).toBe('slur');
    expect(key('V', { shiftKey: true })).toBe('noteToVoice');
  });

  it('leaves fields alone', () => {
    const field = { closest: (sel: string) => (sel.includes('input') ? {} : null) } as unknown as EventTarget;
    expect(key('a', {}, field)).toBeNull();
  });
});
