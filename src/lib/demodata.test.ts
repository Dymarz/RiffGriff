import { describe, expect, it } from 'vitest';
import { daysBetween, shiftDate, shiftDates } from './demodata';

describe('daysBetween', () => {
  it('counts whole days, also across a month, a year and a DST change', () => {
    expect(daysBetween('2026-12-05', '2026-12-05')).toBe(0);
    expect(daysBetween('2026-12-05', '2027-01-04')).toBe(30);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-12-05', '2026-12-01')).toBe(-4);
  });
});

describe('shiftDate', () => {
  it('moves days and local date-times, keeping the time', () => {
    expect(shiftDate('2026-12-05', 3)).toBe('2026-12-08');
    expect(shiftDate('2026-02-27T19:30:00', 2)).toBe('2026-03-01T19:30:00');
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDate('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('leaves other text alone', () => {
    for (const s of ['Romance', 'Classical/Romance.gp', '', '2026', 'Bars 17–24', '2026-12-05 practice']) {
      expect(shiftDate(s, 5)).toBe(s);
    }
  });
});

describe('shiftDates', () => {
  it('moves dated values and day keys anywhere in the data', () => {
    const lib = {
      version: 1,
      songs: {
        'Folk/Greensleeves.gp': {
          addedAt: '2026-06-28',
          statusLog: [{ date: '2026-08-31', status: 'mastered' }],
          sections: [{ id: 's1', fromBar: 0, cleanAt: '2026-11-05T19:30:00' }],
          tags: ['Folk'],
        },
      },
      sessions: [{ song: 'Folk/Greensleeves.gp', date: '2026-12-05T17:40:00', minutes: 5 }],
      plan: { dailyGoal: 30, days: { '2026-12-05': { done: ['p1'] } } },
    };
    const out = shiftDates(lib, 3);
    expect(out.songs['Folk/Greensleeves.gp'].addedAt).toBe('2026-07-01');
    expect(out.songs['Folk/Greensleeves.gp'].statusLog[0]).toEqual({ date: '2026-09-03', status: 'mastered' });
    expect(out.songs['Folk/Greensleeves.gp'].sections[0]).toEqual({ id: 's1', fromBar: 0, cleanAt: '2026-11-08T19:30:00' });
    expect(out.songs['Folk/Greensleeves.gp'].tags).toEqual(['Folk']);
    expect(out.sessions[0]).toEqual({ song: 'Folk/Greensleeves.gp', date: '2026-12-08T17:40:00', minutes: 5 });
    expect(out.plan).toEqual({ dailyGoal: 30, days: { '2026-12-08': { done: ['p1'] } } });
    expect(lib.sessions[0].date).toBe('2026-12-05T17:40:00'); // the input is not changed
  });

  it('returns the same data for no shift', () => {
    const lib = { addedAt: '2026-12-05' };
    expect(shiftDates(lib, 0)).toBe(lib);
  });
});
