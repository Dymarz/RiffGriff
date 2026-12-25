import { describe, expect, it } from 'vitest';
import { mergeLibrary } from './merge';
import { parseLibrary, type Library, type SongEntry } from './library';
import {
  activeRoutine,
  addRoutine,
  appendRoutine,
  chooseRoutine,
  cleanSectionsThisWeek,
  defaultGoalLabel,
  duplicateRoutine,
  editToday,
  emptyPlan,
  goalDaysThisWeek,
  goalProgress,
  itemDetail,
  itemsFor,
  keepToday,
  moveRoutine,
  nextItem,
  normalizePlan,
  orderItems,
  removeRoutine,
  repeatItem,
  songsThisWeek,
  suggestItems,
  tick,
  toggleDone,
  weekMoods,
  type Plan,
  type WeekGoal,
} from './plan';

const TODAY = '2026-12-05'; // a Saturday; its week starts Monday 2026-11-30

const song = (extra: Partial<SongEntry> = {}): SongEntry => ({ tags: [], status: 'wishlist', source: '', notes: '', addedAt: '2026-11-01', ...extra });

function lib(extra: Partial<Library> = {}): Library {
  return {
    version: 1,
    songs: {
      'romance.gp': song({ tags: ['Classical'], status: 'learning', sections: [{ id: 's1', name: 'Climb', fromBar: 4, toBar: 7, status: 'learning', targetTempo: 100, cleanTempo: 80 }] }),
      'minuet.pdf': song({ tags: ['Classical'], status: 'learning', lastPage: 2 }),
      'gallop.gp': song({
        tags: ['Metal'],
        status: 'learning',
        sections: [
          { id: 'r1', name: 'Riff A', fromBar: 0, toBar: 3, status: 'learning', cleanAt: '2026-12-01T19:00:00' },
          { id: 'r2', name: 'Solo', fromBar: 4, toBar: 7, status: 'learning', cleanAt: '2026-11-28T19:00:00' },
        ],
      }),
      'green.gp': song({ tags: ['Folk'], status: 'refresh' }),
    },
    sessions: [
      { song: 'romance.gp', date: '2026-12-01T19:00:00', minutes: 6, maxTempoPercent: 80 },
      { song: 'minuet.pdf', date: '2026-12-02T19:00:00', minutes: 3, maxTempoPercent: 0 },
      { song: 'green.gp', date: '2026-11-14T19:00:00', minutes: 20, maxTempoPercent: 90 },
      { song: 'gallop.gp', date: '2026-12-05T10:00:00', minutes: 12, maxTempoPercent: 85 },
      { song: 'romance.gp', date: '2026-12-05T18:00:00', minutes: 20, maxTempoPercent: 80 },
    ],
    ...extra,
  };
}

const goal = (g: Partial<WeekGoal>): WeekGoal => ({ id: 'g', label: '', kind: 'songs', count: 2, ...g });

describe('normalizePlan', () => {
  it('fills defaults and repairs entries, keeping unknown fields', () => {
    const p = normalizePlan({
      dailyGoal: 'x',
      routine: [{ song: 'a.gp', minutes: 7.6, suggested: 'yes' }, { minutes: 5 }],
      weekGoals: [{ kind: 'songs', tag: 'Classical', count: 0 }, { kind: 'nope' }],
      days: { '2026-12-05': { done: ['a', 3], mood: 'meh', extra: 1 }, bad: {} },
      future: true,
    });
    expect(p.dailyGoal).toBe(30);
    expect(p.routines.main.items).toHaveLength(1);
    expect(p.routines.main.items[0]).toMatchObject({ song: 'a.gp', minutes: 8 });
    expect(p.routines.main.items[0]).not.toHaveProperty('suggested');
    expect(p.weekGoals).toEqual([expect.objectContaining({ kind: 'songs', tag: 'Classical', count: 1 })]);
    expect(p.days).toEqual({ '2026-12-05': { done: ['a'], extra: 1 } });
    expect(p.future).toBe(true);
  });

  it('turns the single routine into the first of several, once', () => {
    const p = normalizePlan({ routine: [{ id: 'a', song: 'a.gp' }] });
    expect(p.routines).toEqual({ main: { name: '', items: [{ id: 'a', song: 'a.gp' }] } });
    expect(p.current).toBe('main');
    expect(p).not.toHaveProperty('routine');
    expect(normalizePlan(p)).toEqual(p);
    expect(normalizePlan({ routine: [] }).routines).toEqual({});
    // an older app wrote `routine` again: the routines win
    expect(normalizePlan({ ...p, routine: [{ song: 'b.gp' }] }).routines).toEqual(p.routines);
  });

  it('repairs routines and a choice that is gone', () => {
    const p = normalizePlan({ routines: { r1: { name: 5, items: 'x', color: 'red' }, r2: { name: 'Metal', items: [{ song: 'a.gp' }] } }, current: 'nope' });
    expect(p.routines.r1).toEqual({ name: '', items: [], color: 'red' });
    expect(p.routines.r2.items).toHaveLength(1);
    expect(p.current).toBe('r1');
  });

  it('is read from library.json', () => {
    const l = parseLibrary(JSON.stringify({ version: 1, songs: {}, sessions: [], plan: { dailyGoal: 45 } }));
    expect(l.plan?.dailyGoal).toBe(45);
    expect(parseLibrary(JSON.stringify({ version: 1, songs: {}, sessions: [] })).plan).toBeUndefined();
  });
});

describe("today's list", () => {
  const routine = [
    { id: 'a', song: 'romance.gp' },
    { id: 'b', song: 'gallop.gp' },
  ];
  const plan: Plan = { ...emptyPlan(), routines: { r1: { name: 'Daily', items: routine } }, current: 'r1' };

  it('follows the routine until the day gets its own list', () => {
    expect(itemsFor(plan, TODAY)).toBe(routine);
    const edited = editToday(plan, TODAY, (l) => l.filter((i) => i.id !== 'a'));
    expect(itemsFor(edited, TODAY).map((i) => i.id)).toEqual(['b']);
    expect(edited.routines.r1.items).toBe(routine);
    expect(itemsFor(edited, '2026-12-06')).toBe(routine);
  });

  it('checks items off and finds the next one', () => {
    const p = toggleDone(plan, TODAY, 'a');
    expect(p.days[TODAY].done).toEqual(['a']);
    expect(nextItem(routine, ['a'])?.id).toBe('b');
    expect(nextItem(routine, ['a', 'b'])).toBeNull();
    expect(toggleDone(p, TODAY, 'a').days[TODAY].done).toEqual([]);
  });

  it('orders items by hand and repeats one for another section', () => {
    expect(orderItems(routine, ['b', 'a']).map((i) => i.id)).toEqual(['b', 'a']);
    expect(orderItems(routine, ['b']).map((i) => i.id)).toEqual(['b', 'a']);
    const l = repeatItem([{ id: 'a', song: 'x.gp', sectionId: 's1', minutes: 5 }, routine[1]], 'a', 's2');
    expect(l.map((i) => i.sectionId)).toEqual(['s1', 's2', undefined]);
    expect(l[1].minutes).toBe(5);
    expect(l[1].id).not.toBe('a');
  });
});

describe('routines', () => {
  const a = { id: 'a', song: 'romance.gp' };
  const b = { id: 'b', song: 'gallop.gp', suggested: true };
  const two = addRoutine(addRoutine(emptyPlan(), TODAY, 'r1', 'Classical', [a]), TODAY, 'r2', 'Metal', [b]);

  it('adds and chooses routines; the choice holds on the next day', () => {
    expect(Object.keys(two.routines)).toEqual(['r1', 'r2']);
    expect(itemsFor(two, TODAY)).toEqual([{ id: 'b', song: 'gallop.gp' }]);
    const p = chooseRoutine(two, TODAY, 'r1');
    expect(itemsFor(p, TODAY)).toEqual([a]);
    expect(itemsFor(p, '2026-12-06')).toEqual([a]);
    expect(chooseRoutine(two, TODAY, 'gone')).toBe(two);
  });

  it("choosing drops the day's own list but keeps checks and mood", () => {
    const day = { items: [], source: 'suggest' as const, done: ['a'], mood: 'ok' as const };
    const p = { ...two, days: { [TODAY]: day } };
    expect(activeRoutine(p, TODAY)).toBeNull();
    const q = chooseRoutine(p, TODAY, 'r1');
    expect(activeRoutine(q, TODAY)).toBe('r1');
    expect(q.days[TODAY]).toEqual({ done: ['a'], mood: 'ok' });
  });

  it("appends to today only, and keeps today's list when asked", () => {
    const p = appendRoutine(appendRoutine(two, TODAY, 'r1'), TODAY, 'r1');
    expect(itemsFor(p, TODAY).map((i) => i.id)).toEqual(['b', 'a']);
    expect(p.routines.r2.items).toHaveLength(1);
    const kept = keepToday(p, TODAY);
    expect(kept.routines.r2.items.map((i) => i.id)).toEqual(['b', 'a']);
    expect(kept.days[TODAY].items).toBeUndefined();
  });

  it('duplicates, moves and removes', () => {
    const p = duplicateRoutine(two, TODAY, 'r1', 'r3', 'Copy');
    expect(Object.keys(p.routines)).toEqual(['r1', 'r3', 'r2']);
    expect(p.routines.r3.items[0]).toMatchObject({ song: 'romance.gp' });
    expect(p.routines.r3.items[0].id).not.toBe('a');
    expect(Object.keys(moveRoutine(p, 'r2', -1).routines)).toEqual(['r1', 'r2', 'r3']);
    expect(moveRoutine(p, 'r1', -1)).toBe(p);
    expect(removeRoutine(p, TODAY, 'r3').current).toBe('r2');
    const last = removeRoutine(removeRoutine(two, TODAY, 'r2'), TODAY, 'r1');
    expect(last.current).toBeUndefined();
    expect(itemsFor(last, TODAY)).toEqual([]);
  });

  it('keeps changes made to different routines on two devices', () => {
    const base = lib({ plan: two });
    const ours = lib({ plan: { ...two, routines: { ...two.routines, r1: { name: 'Klassik', items: [a] } } } });
    const theirs = lib({ plan: { ...two, routines: { ...two.routines, r2: { name: 'Metal', items: [] } } } });
    const m = mergeLibrary(base, ours, theirs).plan!;
    expect(m.routines.r1.name).toBe('Klassik');
    expect(m.routines.r2.items).toEqual([]);
  });
});

describe('daily goal', () => {
  it('counts days of this week that reached the goal', () => {
    expect(goalDaysThisWeek(lib(), TODAY, 30)).toBe(1); // Saturday: 12 + 20
    expect(goalDaysThisWeek(lib(), TODAY, 5)).toBe(2); // Tue 6, Sat 32
  });

  it('lists the moods of the week, Monday first', () => {
    const p = { ...emptyPlan(), days: { '2026-12-01': { mood: 'good' as const } } };
    const w = weekMoods(p, TODAY);
    expect(w).toHaveLength(7);
    expect(w[0].day).toBe('2026-11-30');
    expect(w[1].mood).toBe('good');
  });
});

describe('weekly goals', () => {
  it('counts songs with a tag practiced 5+ minutes this week', () => {
    expect(songsThisWeek(lib(), TODAY, 'classical')).toEqual(['romance.gp']); // minuet only 3 min
    expect(songsThisWeek(lib(), TODAY).sort()).toEqual(['gallop.gp', 'romance.gp']);
  });

  it('counts sections confirmed clean this week', () => {
    expect(cleanSectionsThisWeek(lib(), TODAY, 'Metal')).toEqual([{ song: 'gallop.gp', id: 'r1' }]); // the solo was last week
    expect(cleanSectionsThisWeek(lib(), TODAY, undefined, 'solo')).toEqual([]);
  });

  it('counts manual ticks per week', () => {
    const g = goal({ id: 'm', kind: 'manual', count: 1 });
    let p: Plan = { ...emptyPlan(), weekGoals: [g] };
    p = tick(p, 'm', TODAY, 1);
    expect(goalProgress(lib(), p, g, TODAY)).toBe(1);
    expect(goalProgress(lib(), p, g, '2026-12-07')).toBe(0); // next week starts fresh
    expect(goalProgress(lib(), tick(p, 'm', TODAY, -1), g, TODAY)).toBe(0);
  });

  it('labels goals from their settings', () => {
    expect(defaultGoalLabel({ kind: 'songs', tag: 'Classical', count: 2 })).toBe('Classical: 2 songs');
    expect(defaultGoalLabel({ kind: 'sections', tag: 'Death Metal', count: 2, match: 'Riff' })).toBe('Death Metal: 2 riffs');
    expect(defaultGoalLabel({ kind: 'sections', count: 1, match: 'Solo' })).toBe('1 solo');
  });
});

describe('suggestions', () => {
  const existing = new Set(['romance.gp', 'minuet.pdf', 'gallop.gp', 'green.gp']);

  it('suggests songs being learned at their next section, filling up to the goal', () => {
    const l = lib({ sessions: [] });
    const items = suggestItems(l, emptyPlan(), TODAY, existing, []);
    expect(items).toHaveLength(3); // 30 min goal, 10 min each
    expect(items.every((i) => i.suggested)).toBe(true);
    expect(items.map((i) => i.song)).toEqual(['gallop.gp', 'green.gp', 'minuet.pdf']); // never practiced: by title
    expect(items[0].sectionId).toBe('r1');
    expect(items[2]).not.toHaveProperty('sectionId');
  });

  it('puts songs that help an open weekly goal first and skips songs on the list', () => {
    const plan: Plan = { ...emptyPlan(), weekGoals: [goal({ kind: 'songs', tag: 'Folk', count: 1 })] };
    const items = suggestItems(lib({ sessions: [] }), plan, TODAY, existing, []);
    expect(items[0].song).toBe('green.gp');
    const more = suggestItems(lib({ sessions: [] }), plan, TODAY, existing, [{ id: 'x', song: 'green.gp' }]);
    expect(more.map((i) => i.song)).not.toContain('green.gp');
  });

  it('adds at least one item when the goal is already covered', () => {
    expect(suggestItems(lib(), emptyPlan(), TODAY, existing, [{ id: 'x', song: 'romance.gp', minutes: 60 }])).toHaveLength(1);
  });
});

describe('itemDetail', () => {
  it('describes section, sheet music and refresh', () => {
    const l = lib();
    expect(itemDetail(l, { id: 'a', song: 'romance.gp', sectionId: 's1' }, TODAY)).toBe('Section Climb · bars 5–8 · clean 80%');
    expect(itemDetail(l, { id: 'b', song: 'minuet.pdf' }, TODAY)).toBe('Sheet music · page 2');
    expect(itemDetail(l, { id: 'c', song: 'green.gp' }, TODAY)).toBe('From where you left off · Needs refresh · not practiced for 21 days');
    expect(itemDetail(l, { id: 'd', song: 'green.gp', note: 'Warm-up' }, TODAY)).toBe('Warm-up · Needs refresh · not practiced for 21 days');
  });
});
