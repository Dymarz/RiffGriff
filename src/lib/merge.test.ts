import { describe, expect, it } from 'vitest';
import { mergeLibrary } from './merge';
import { changeStatus, emptyLibrary, newSong, removeSongs, updateSong, upsertSession, type Library } from './library';

const day = new Date('2026-12-07T12:00:00');
function base(): Library {
  const lib = emptyLibrary();
  lib.songs = { 'a.gp': { ...newSong(day), tags: ['rock'] }, 'b.gp': newSong(day), 'c.gp': newSong(day) };
  lib.sessions = [{ song: 'a.gp', date: '2026-12-06T10:00:00', minutes: 10, maxTempoPercent: 80 }];
  return lib;
}

describe('mergeLibrary', () => {
  it('keeps the practice session of one tab and the tag change of the other (D3)', () => {
    const b = base();
    const tabA = upsertSession(b, { song: 'a.gp', date: '2026-12-07T09:00:00', minutes: 45, maxTempoPercent: 90 });
    const tabB = updateSong(b, 'b.gp', { tags: ['metal'] });
    const m = mergeLibrary(b, tabB, tabA); // tab B writes after tab A
    expect(m.sessions.map((s) => s.minutes)).toEqual([10, 45]);
    expect(m.songs['b.gp'].tags).toEqual(['metal']);
    expect(m.songs['a.gp'].tags).toEqual(['rock']);
  });

  it('merges changes to different fields of one song', () => {
    const b = base();
    const ours = updateSong(b, 'a.gp', { notes: 'slow down' });
    const theirs = changeStatus(b, 'a.gp', 'learning', day);
    const m = mergeLibrary(b, ours, theirs);
    expect(m.songs['a.gp'].notes).toBe('slow down');
    expect(m.songs['a.gp'].status).toBe('learning');
    expect(m.songs['a.gp'].statusLog).toEqual(theirs.songs['a.gp'].statusLog);
  });

  it('both changed the same field: ours wins', () => {
    const b = base();
    const m = mergeLibrary(b, updateSong(b, 'a.gp', { notes: 'ours' }), updateSong(b, 'a.gp', { notes: 'theirs' }));
    expect(m.songs['a.gp'].notes).toBe('ours');
  });

  it('a deletion on one side survives when the other side left the entry alone', () => {
    const b = base();
    const theirs = removeSongs(b, ['a.gp']);
    const ours = updateSong(b, 'c.gp', { notes: 'x' });
    const m = mergeLibrary(b, ours, theirs);
    expect(m.songs['a.gp']).toBeUndefined();
    expect(m.sessions).toEqual(b.sessions); // sessions are history and stay
    expect(m.songs['c.gp'].notes).toBe('x');
  });

  it('a deleted entry that the other side changed is kept', () => {
    const b = base();
    const m = mergeLibrary(b, updateSong(b, 'b.gp', { notes: 'keep me' }), removeSongs(b, ['b.gp']));
    expect(m.songs['b.gp'].notes).toBe('keep me');
  });

  it('the same visit saved by both sides keeps the longer time', () => {
    const b = base();
    const s = { song: 'a.gp', date: '2026-12-07T09:00:00', maxTempoPercent: 90 };
    const m = mergeLibrary(b, upsertSession(b, { ...s, minutes: 12 }), upsertSession(b, { ...s, minutes: 30 }));
    expect(m.sessions.find((x) => x.date === s.date)?.minutes).toBe(30);
  });

  it('keeps unknown top-level fields and the plan of both sides', () => {
    const b = { ...base(), plan: { dailyMinutes: 30 } } as unknown as Library;
    const ours = { ...b, plan: { ...b.plan, routine: [] } } as unknown as Library;
    const theirs = { ...b, future: { x: 1 } } as Library;
    const m = mergeLibrary(b, ours, theirs);
    expect(m.future).toEqual({ x: 1 });
    expect(m.plan).toEqual({ dailyMinutes: 30, routine: [] });
  });

  it('nothing changed elsewhere: ours as is', () => {
    const b = base();
    const ours = updateSong(b, 'a.gp', { notes: 'n' });
    expect(mergeLibrary(b, ours, b)).toEqual(ours);
  });
});
