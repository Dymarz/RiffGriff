import { describe, expect, it } from 'vitest';
import { parseLibrary, type Library, type SongEntry } from './library';
import {
  cleanSectionsThisWeek,
  defaultGoalLabel,
  editToday,
  emptyPlan,
  goalDaysThisWeek,
  goalProgress,
  itemDetail,
  itemsFor,
  moveItem,
  nextItem,
  normalizePlan,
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
    expect(p.routine).toHaveLength(1);
    expect(p.routine[0]).toMatchObject({ song: 'a.gp', minutes: 8 });
    expect(p.routine[0]).not.toHaveProperty('suggested');
    expect(p.weekGoals).toEqual([expect.objectContaining({ kind: 'songs', tag: 'Classical', count: 1 })]);
    expect(p.days).toEqual({ '2026-12-05': { done: ['a'], extra: 1 } });
    expect(p.future).toBe(true);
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
  const plan: Plan = { ...emptyPlan(), routine };

  it('follows the routine until the day gets its own list', () => {
    expect(itemsFor(plan, TODAY)).toBe(routine);
    const edited = editToday(plan, TODAY, (l) => l.filter((i) => i.id !== 'a'));
    expect(itemsFor(edited, TODAY).map((i) => i.id)).toEqual(['b']);
    expect(edited.routine).toBe(routine);
    expect(itemsFor(edited, '2026-12-06')).toBe(routine);
  });

  it('checks items off and finds the next one', () => {
    const p = toggleDone(plan, TODAY, 'a');
    expect(p.days[TODAY].done).toEqual(['a']);
    expect(nextItem(routine, ['a'])?.id).toBe('b');
    expect(nextItem(routine, ['a', 'b'])).toBeNull();
    expect(toggleDone(p, TODAY, 'a').days[TODAY].done).toEqual([]);
  });

  it('moves items', () => {
    expect(moveItem(routine, 'b', -1).map((i) => i.id)).toEqual(['b', 'a']);
    expect(moveItem(routine, 'a', -1)).toBe(routine);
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
    expect(itemDetail(l, { id: 'a', song: 'romance.gp', sectionId: 's1' }, TODAY)).toBe('Section Climb · bars 5–8 · clean 80% → 100%');
    expect(itemDetail(l, { id: 'b', song: 'minuet.pdf' }, TODAY)).toBe('Sheet music · page 2');
    expect(itemDetail(l, { id: 'c', song: 'green.gp' }, TODAY)).toBe('From where you left off · Needs refresh · not practiced for 21 days');
    expect(itemDetail(l, { id: 'd', song: 'green.gp', note: 'Warm-up' }, TODAY)).toBe('Warm-up · Needs refresh · not practiced for 21 days');
  });
});
