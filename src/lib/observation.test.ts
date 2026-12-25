import { describe, expect, it } from 'vitest';
import { weekDays } from './gig';
import { addDays } from './history';
import type { Library, SongEntry } from './library';
import { keepObservation, observationOf, observationText, pickObservation } from './observation';
import { lastPlayed, markOpened } from './opened';
import { emptyPlan, normalizePlan } from './plan';
import type { Observation } from './plandata';

const TODAY = '2026-12-25';
const ago = (n: number) => addDays(TODAY, -n);
const song = (extra: Partial<SongEntry> = {}): SongEntry => ({ tags: [], status: 'learning', source: '', notes: '', addedAt: '2026-01-01', ...extra });
const clean = (path: string, days: number, tempo: number) => ({ song: path, date: `${ago(days)}T19:00:00`, minutes: 5, maxTempoPercent: 100, cleanTempoPercent: tempo });
const lib = (songs: Library['songs'], extra: Partial<Library> = {}): Library => ({ version: 1, songs, sessions: [], openedSince: ago(60), ...extra });

describe('opened songs', () => {
  it('notes a day once, remembers the start and drops old days', () => {
    const l = markOpened(lib({ a: song({ opened: { [ago(200)]: 1, [ago(3)]: 1 } }) }, { openedSince: undefined }), 'a', TODAY);
    expect(Object.keys(l.songs.a.opened!)).toEqual([ago(3), TODAY]);
    expect(l.openedSince).toBe(TODAY);
    expect(markOpened(l, 'a', TODAY)).toBe(l);
    expect(markOpened(l, 'gone', TODAY)).toBe(l);
  });

  it('counts for the last day played and the practice days a week', () => {
    const opened = Object.fromEntries([1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 27].map((n) => [ago(n), 1 as const]));
    const l = lib({ a: song({ opened }) }, { sessions: [clean('a', 20, 60)] });
    expect(lastPlayed(l).get('a')).toBe(ago(1));
    expect(weekDays(l, TODAY)).toBe(3);
  });
});

describe('observation of the day', () => {
  it('sees a higher clean tempo, but not playback or old news', () => {
    const l = lib({ a: song(), b: song() }, { sessions: [clean('a', 30, 60), clean('a', 2, 75), clean('b', 40, 60), clean('b', 20, 90)] });
    expect(pickObservation(l, {}, TODAY)).toEqual({ kind: 'progress', song: 'a', from: 60, to: 75, days: 30 });
    const played = { ...l, sessions: l.sessions.map(({ cleanTempoPercent: _c, ...s }) => s) };
    expect(pickObservation(played, {}, TODAY)).toBeNull();
  });

  it('sees a song that sits after weeks of learning', () => {
    const statusLog = [{ date: ago(40), status: 'learning' as const }, { date: ago(2), status: 'mastered' as const }];
    expect(pickObservation(lib({ a: song({ status: 'mastered', statusLog }) }), {}, TODAY)).toEqual({ kind: 'mastered', song: 'a', days: 38 });
  });

  it('calls a song forgotten only when it was neither practiced nor open, and only after noting long enough', () => {
    const songs = { a: song({ status: 'mastered' }) };
    const l = lib(songs, { sessions: [clean('a', 26, 60)] });
    expect(pickObservation(l, {}, TODAY)).toEqual({ kind: 'forgotten', song: 'a', days: 26 });
    expect(pickObservation(l, {}, TODAY, new Set())).toBeNull(); // its file is gone
    expect(pickObservation({ ...l, openedSince: ago(5) }, {}, TODAY)).toBeNull();
    expect(pickObservation(markOpened(l, 'a', ago(4)), {}, TODAY)).toBeNull();
    expect(pickObservation(lib(songs), {}, TODAY)).toBeNull(); // never played: nothing to miss
  });

  it('compares the mix of tags at most once a week', () => {
    const opened = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [ago(i), 1 as const]));
    const metal = song({ tags: ['Metal', 'Solo'], opened });
    const l = lib({ a: metal, b: song({ tags: ['Classical'], opened: { [ago(1)]: 1 } }), c: song({ tags: ['Classical'] }), d: song({ tags: ['Classical'] }) });
    const o = pickObservation(l, {}, TODAY)!;
    expect(o).toEqual({ kind: 'mix', tag: 'Metal', share: 91, other: 'Classical', otherShare: 9 });
    expect(pickObservation(l, { [ago(3)]: o }, TODAY)).toBeNull();
    expect(pickObservation(l, { [ago(7)]: o }, TODAY)).toEqual(o);
  });

  it('repeats nothing within two weeks and stays for the day', () => {
    const l = lib({ a: song(), b: song({ status: 'refresh' }) }, { sessions: [clean('a', 30, 60), clean('a', 2, 75), clean('b', 25, 50)] });
    const first = pickObservation(l, {}, TODAY)!;
    const plan = keepObservation({ ...emptyPlan(), observed: { [ago(30)]: first } }, TODAY, first);
    expect(Object.keys(plan.observed!)).toEqual([TODAY]);
    expect(observationOf(l, plan, TODAY)).toEqual(first);
    expect(pickObservation(l, plan.observed!, addDays(TODAY, 1))?.kind).toBe('forgotten');
  });

  it('goes once the forgotten song is played', () => {
    const o: Observation = { kind: 'forgotten', song: 'a', days: 26 };
    const l = lib({ a: song({ title: 'Romance', status: 'mastered' }) });
    const plan = keepObservation(emptyPlan(), TODAY, o);
    expect(observationText(l, observationOf(l, plan, TODAY)!).subject).toBe('Romance');
    expect(observationOf(markOpened(l, 'a', TODAY), plan, TODAY)).toBeNull();
  });

  it('drops unknown observations when read, but keeps goals and ratings of older versions', () => {
    const p = normalizePlan({ dailyGoal: 45, weekGoals: [{ id: 'g' }], observed: { [TODAY]: { kind: 'future' }, [ago(1)]: { kind: 'forgotten', song: 'a', days: 30 } }, days: { [TODAY]: { mood: 'ok', note: 'x' } } });
    expect(Object.keys(p.observed!)).toEqual([ago(1)]);
    expect(p).toMatchObject({ dailyGoal: 45, weekGoals: [{ id: 'g' }], days: { [TODAY]: { mood: 'ok', note: 'x' } } });
  });
});
