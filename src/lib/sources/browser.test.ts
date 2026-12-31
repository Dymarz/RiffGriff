import { describe, expect, it } from 'vitest';
import { canPickFolder, pickedFolder } from './browser';

const f = (path: string) => ({ file: new File(['x'], path.split('/').pop()!), path });

describe('canPickFolder', () => {
  const apple = 'Apple Computer, Inc.';
  it('iPhone and iPad: from Safari 18.4 on, with or without a trackpad', () => {
    expect(canPickFolder({ vendor: apple, touch: true, finePointer: false, hasIterator: true })).toBe(true);
    expect(canPickFolder({ vendor: apple, touch: true, finePointer: false, hasIterator: false })).toBe(false);
    expect(canPickFolder({ vendor: apple, touch: true, finePointer: true, hasIterator: false })).toBe(false);
  });
  it('elsewhere: on a computer only', () => {
    expect(canPickFolder({ vendor: apple, touch: false, finePointer: true, hasIterator: false })).toBe(true);
    expect(canPickFolder({ vendor: '', touch: false, finePointer: true, hasIterator: true })).toBe(true);
    expect(canPickFolder({ vendor: '', touch: true, finePointer: false, hasIterator: true })).toBe(false);
  });
});

describe('pickedFolder', () => {
  it('keys library files relative to the picked folder and finds its library.json', () => {
    const p = pickedFolder([
      f('Tabs/Metal/Deathcore/Aborted/Retrogore/Termination Redux.gp'),
      f('Tabs/Classical/Lagrima.pdf'),
      f('Tabs/library.json'),
      f('Tabs/Metal/library.json'), // only the root one counts
      f('Tabs/notes.txt'),
      f('Tabs/.git/config'),
      f('Tabs/.hidden/Song.gp5'),
    ])!;
    expect(p.name).toBe('Tabs');
    expect([...p.files.keys()]).toEqual(['Classical/Lagrima.pdf', 'Metal/Deathcore/Aborted/Retrogore/Termination Redux.gp']);
    expect(p.libraryFile?.name).toBe('library.json');
  });

  it('returns null for an empty pick and files read back as themselves', async () => {
    expect(pickedFolder([])).toBeNull();
    const p = pickedFolder([f('Tabs/Song.gp')])!;
    expect(p.libraryFile).toBeNull();
    expect(await (await p.files.get('Song.gp')!.getFile()).text()).toBe('x');
  });
});
