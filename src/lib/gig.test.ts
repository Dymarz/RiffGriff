import { describe, expect, it } from 'vitest';
import { changeSpots, confirmRun, confirmWarm, focusOf, gigPhase, gigSongs, isDone, isOpen, judge, newGig, nextFocus, outlook, patchGigSong, todosFor, toggleTodo, warmOf, weekDays } from './gig';
import type { Library, Session } from './library';
import { mergeLibrary } from './merge';
import { addRoutine, duplicateRoutine, emptyPlan, normalizePlan } from './plan';
import type { Gig } from './plandata';

const TODAY = '2026-12-05';
const SONGS = ['a', 'b', 'c', 'd'];
const section = (id: string) => ({ id, name: id, fromBar: 0, toBar: 3, status: 'learning' as const });
const session = (day: string): Session => ({ song: 'a', date: `${day}T19:00:00`, minutes: 10, maxTempoPercent: 80 });
const lib = (sessions: Session[] = []): Library => ({ version: 1, songs: {}, sessions });

function gig(): Gig {
  let g = newGig('2027-02-05');
  g = judge(g, 'a', 'ok', [], '2026-12-01');
  g = judge(g, 'b', 'spots', [{ section: 's1', text: 'Solo' }], '2026-12-02');
  g = judge(g, 'c', 'big', todosFor('big', [section('x'), section('y')]), '2026-12-02');
  return judge(g, 'd', 'unsure', todosFor('unsure', []), '2026-12-02');
}

describe('gig songs', () => {
  it('takes each song of the routine once, without missing files', () => {
    const items = ['a', 'b', 'a', 'gone'].map((song, i) => ({ id: `${i}`, song }));
    expect(gigSongs({ name: '', items }, new Set(['a', 'b']))).toEqual(['a', 'b']);
  });

  it('makes todos from the judgement', () => {
    expect(todosFor('big', [section('x')])).toEqual([{ section: 'x', text: 'x' }]);
    expect(todosFor('big', []).map((x) => x.step)).toEqual(['slow', 'faster']);
    expect(todosFor('ok', [section('x')])).toEqual([]);
  });

  it('is finished only after runs on two different days', () => {
    let g = confirmRun(confirmRun(gig(), 'b', TODAY), 'b', TODAY);
    expect(isDone(g.songs.b)).toBe(false);
    expect(isOpen(g.songs.b)).toBe(false);
    g = confirmRun(g, 'b', '2026-12-06');
    expect(isDone(g.songs.b)).toBe(true);
  });

  it('keeps ticks when the spots change, and starts over when judged again', () => {
    let g = toggleTodo(gig(), 'b', 0, TODAY);
    g = changeSpots(g, 'b', [{ section: 's1', text: 'Solo' }, { text: 'bar 12' }]);
    expect(g.songs.b.todo.map((x) => !!x.done)).toEqual([true, false]);
    expect(toggleTodo(g, 'b', 0, TODAY).songs.b.todo[0]).not.toHaveProperty('done');
    expect(judge(confirmRun(g, 'b', TODAY), 'b', 'unsure', [], TODAY).songs.b.runs).toEqual([]);
  });
});

describe('gig day', () => {
  it('knows the phase', () => {
    const g = gig();
    expect(gigPhase(g, [...SONGS, 'new'], TODAY)).toBe('judge');
    expect(gigPhase(g, SONGS, TODAY)).toBe('daily');
    expect(gigPhase(g, SONGS, '2027-02-02')).toBe('daily');
    expect(gigPhase(g, SONGS, '2027-02-03')).toBe('final');
    expect(gigPhase(g, SONGS, '2027-02-05')).toBe('today');
    expect(gigPhase(g, SONGS, '2027-02-06')).toBe('over');
  });

  it('judges every song first, and rehearses only as long as wanted', () => {
    expect(gigPhase(newGig('2026-12-11'), SONGS, TODAY)).toBe('judge');
    expect(gigPhase(newGig('2026-12-06'), SONGS, TODAY)).toBe('judge');
    expect(gigPhase({ ...gig(), rehearse: 0 }, SONGS, '2027-02-04')).toBe('daily');
    expect(gigPhase({ ...gig(), rehearse: 7 }, SONGS, '2027-01-29')).toBe('final');
    const { rehearse: _r, ...old } = gig();
    expect(gigPhase(old, SONGS, '2027-01-30')).toBe('daily'); // made before it could be chosen
  });

  it('takes the most work first and stays with the focus while polishing', () => {
    let g: Gig = gig();
    expect(focusOf(g, SONGS)).toBe('c');
    expect(nextFocus(g, SONGS, 'c')).toBe('d');
    g = confirmRun({ ...g, focus: 'b' }, 'b', TODAY);
    expect(focusOf(g, SONGS)).toBe('b');
    expect(focusOf(patchGigSong(g, 'b', { reserve: true }), SONGS)).toBe('c');
  });

  it('asks for a due second run first, also of the focus, else keeps a finished song warm', () => {
    let g: Gig = gig();
    expect(warmOf(g, SONGS, TODAY)).toEqual({ song: 'a', kind: 'keep', done: false });
    g = confirmRun({ ...g, focus: 'b' }, 'b', TODAY);
    expect(warmOf(g, SONGS, TODAY)?.song).toBe('a');
    const w = warmOf(g, SONGS, '2026-12-06')!;
    expect(w).toEqual({ song: 'b', kind: 'second', done: false });
    g = confirmWarm(g, w, '2026-12-06');
    expect(isDone(g.songs.b)).toBe(true);
    expect(warmOf(g, SONGS, '2026-12-06')).toEqual({ song: 'b', kind: 'second', done: true });
  });
});

describe('gig outlook', () => {
  it('reads the practice days a week from the history', () => {
    expect(weekDays(lib(), TODAY)).toBe(5);
    expect(weekDays(lib([session('2026-12-04')]), TODAY)).toBe(5);
    const three = ['2026-11-09', '2026-11-11', '2026-11-13', '2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30', '2026-12-02', '2026-12-04'];
    expect(weekDays(lib(three.map(session)), TODAY)).toBe(5); // opened songs not noted yet
    expect(weekDays({ ...lib(three.map(session)), openedSince: '2026-11-01' }, TODAY)).toBe(3);
    expect(weekDays({ ...lib(three.map(session)), openedSince: '2026-11-28' }, TODAY)).toBe(5);
  });

  it('suggests a reserve only when time is short', () => {
    const g = gig(); // b 2, c 4, d 3 days
    expect(outlook(lib(), g, SONGS, TODAY)).toEqual({ need: 9, have: 43, perWeek: 5, reserve: [] });
    const tight = outlook(lib(), { ...g, date: '2026-12-16' }, SONGS, TODAY);
    expect(tight).toMatchObject({ need: 9, have: 6, reserve: ['d'] });
  });
});

describe('gig data', () => {
  it('is repaired when read, and dropped without a date', () => {
    const read = (gig: unknown) => normalizePlan({ routines: { r1: { name: 'Gig', items: [], gig } } }).routines.r1.gig;
    expect(read(gig())).toEqual(gig());
    expect(read({ date: 'soon' })).toBeUndefined();
    expect(read({ date: '2027-02-05', rehearse: 'x' })).toEqual({ date: '2027-02-05', songs: {} });
    expect(read({ date: '2027-02-05', songs: { a: { state: 'nope' }, b: { state: 'spots', todo: [{ text: 'x' }, {}, 3], runs: ['2026-12-05', 1] } }, extra: 1 })).toEqual({
      date: '2027-02-05',
      songs: { b: { state: 'spots', todo: [{ text: 'x' }], runs: ['2026-12-05'], last: '' } },
      extra: 1,
    });
  });

  it('keeps progress on different songs from two devices; a copy of the routine starts without it', () => {
    const plan = addRoutine(emptyPlan(), TODAY, 'r1', 'Gig', []);
    const at = (g: Gig): Library => ({ ...lib(), plan: { ...plan, routines: { r1: { name: 'Gig', items: [], gig: g } } } });
    const m = mergeLibrary(at(gig()), at(confirmRun(gig(), 'b', TODAY)), at(toggleTodo(gig(), 'd', 0, TODAY))).plan!;
    expect(m.routines.r1.gig!.songs.b.runs).toEqual([TODAY]);
    expect(m.routines.r1.gig!.songs.d.todo[0].done).toBe(TODAY);
    expect(duplicateRoutine(m, TODAY, 'r1', 'r2', 'Copy').routines.r2.gig).toBeUndefined();
  });
});
