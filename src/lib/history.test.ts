import { describe, expect, it } from 'vitest';
import {
  addDays,
  currentStreak,
  daysBetween,
  isStale,
  minutesBySong,
  rangeStart,
  songRows,
  statusChanges,
  statusPhases,
  weekStart,
  weeklyTotals,
  formatMinutes,
  intensity,
  minutesByDay,
  monthMinutes,
  monthWeeks,
  sessionsOnDay,
  weekMinutes,
  weekdayIndex,
} from './history';
import { emptyLibrary, newSong, type Library, type Session, type SongEntry } from './library';

const s = (date: string, minutes: number, song = 'a.gp4'): Session => ({ song, date, minutes, maxTempoPercent: 100 });

describe('day arithmetic', () => {
  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30'); // DST switch in Europe
  });

  it('uses Monday as first weekday', () => {
    expect(weekdayIndex('2026-11-30')).toBe(0); // Monday
    expect(weekdayIndex('2026-12-06')).toBe(6); // Sunday
  });
});

describe('monthWeeks', () => {
  it('pads December 2026 (starts on a Tuesday) to full weeks', () => {
    const weeks = monthWeeks(2026, 12);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
  });

  it('handles February in a leap year', () => {
    expect(monthWeeks(2028, 2).flat().filter(Boolean)).toHaveLength(29);
  });
});

describe('aggregations', () => {
  const sessions = [
    s('2026-12-04T19:00:00', 20),
    s('2026-12-04T08:00:00', 10, 'b.gp5'),
    s('2026-12-03T19:00:00', 15),
    s('2026-12-02T19:00:00', 5),
    s('2026-11-30T19:00:00', 30),
    s('2026-11-28T19:00:00', 45),
  ];
  const byDay = minutesByDay(sessions);

  it('sums minutes per day', () => {
    expect(byDay.get('2026-12-04')).toBe(30);
  });

  it('lists sessions of a day in time order', () => {
    expect(sessionsOnDay(sessions, '2026-12-04').map((x) => x.song)).toEqual(['b.gp5', 'a.gp4']);
  });

  it('counts the streak up to today, or up to yesterday if today is still open', () => {
    expect(currentStreak(byDay, '2026-12-04')).toBe(3);
    expect(currentStreak(byDay, '2026-12-05')).toBe(3);
    expect(currentStreak(byDay, '2026-12-06')).toBe(0);
  });

  it('sums the current week (Mon–today) and month', () => {
    expect(weekMinutes(byDay, '2026-12-04')).toBe(30 + 15 + 5 + 30); // Mon 30 Nov … Fri 4 Dec
    expect(monthMinutes(byDay, 2026, 12)).toBe(50);
    expect(monthMinutes(byDay, 2026, 11)).toBe(75);
  });
});

describe('formatting', () => {
  it('maps minutes to fixed intensity buckets', () => {
    expect([0, 1, 14, 15, 29, 30, 59, 60, 200].map(intensity)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('formats minutes', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(135)).toBe('2 h 15 min');
  });
});

describe('weekly and per-song totals', () => {
  const sessions = [s('2026-11-30T10:00:00', 20, 'a'), s('2026-12-03T10:00:00', 10, 'b'), s('2026-11-20T10:00:00', 30, 'a')];

  it('finds the Monday of a week and day differences', () => {
    expect(weekStart('2026-12-05')).toBe('2026-11-30');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(daysBetween('2026-11-30', '2026-12-05')).toBe(5);
    expect(rangeStart('2026-12-05', 4)).toBe('2026-11-09');
  });

  it('sums minutes per week, oldest first, ending with the current week', () => {
    expect(weeklyTotals(minutesByDay(sessions), '2026-12-05', 3)).toEqual([
      { start: '2026-11-16', minutes: 30 },
      { start: '2026-11-23', minutes: 0 },
      { start: '2026-11-30', minutes: 30 },
    ]);
  });

  it('ranks songs by minutes within a range', () => {
    expect(minutesBySong(sessions, '2026-11-01', '2026-12-05')).toEqual([
      { song: 'a', minutes: 50 },
      { song: 'b', minutes: 10 },
    ]);
    expect(minutesBySong(sessions, '2026-11-25', '2026-12-05')).toEqual([
      { song: 'a', minutes: 20 },
      { song: 'b', minutes: 10 },
    ]);
  });
});

describe('status phases', () => {
  const song = (extra: Partial<SongEntry>): SongEntry => ({ ...newSong(new Date('2026-01-01T12:00:00')), ...extra });

  it('clips logged phases to the range', () => {
    const phases = statusPhases(
      song({
        status: 'mastered',
        statusLog: [
          { date: '2026-01-01', status: 'wishlist' },
          { date: '2026-03-01', status: 'learning' },
          { date: '2026-06-01', status: 'mastered' },
        ],
      }),
      '2026-04-01',
      '2026-12-05',
    );
    expect(phases).toEqual([
      { status: 'learning', from: '2026-04-01', to: '2026-06-01', since: '2026-03-01' },
      { status: 'mastered', from: '2026-06-01', to: '2026-12-06', since: '2026-06-01' },
    ]);
  });

  it('uses the current status since addedAt without a log', () => {
    expect(statusPhases(song({ status: 'learning', addedAt: '2026-11-01' }), '2026-06-01', '2026-12-05')).toEqual([
      { status: 'learning', from: '2026-11-01', to: '2026-12-06', since: '2026-11-01' },
    ]);
  });

  it('lists only real changes to a status, newest first', () => {
    const lib: Library = emptyLibrary();
    lib.songs.a = song({ statusLog: [{ date: '2026-01-01', status: 'mastered' }] }); // initial entry: not a change
    lib.songs.b = song({
      statusLog: [
        { date: '2026-01-01', status: 'learning' },
        { date: '2026-02-01', status: 'mastered' },
      ],
    });
    lib.songs.c = song({
      statusLog: [
        { date: '2026-01-01', status: 'learning' },
        { date: '2026-05-01', status: 'mastered' },
      ],
    });
    expect(statusChanges(lib, 'mastered')).toEqual([
      { song: 'c', date: '2026-05-01' },
      { song: 'b', date: '2026-02-01' },
    ]);
  });
});

describe('song rows', () => {
  const lib: Library = emptyLibrary();
  const add = (path: string, status: SongEntry['status']) => (lib.songs[path] = { ...newSong(), status });
  add('learn-old.gp5', 'learning');
  add('learn-new.gp5', 'learning');
  add('learn-never.gp5', 'learning');
  add('done.gp5', 'mastered');
  add('wish.gp5', 'wishlist');
  lib.sessions = [
    s('2026-10-01T10:00:00', 10, 'learn-old.gp5'),
    s('2026-12-01T10:00:00', 15, 'learn-new.gp5'),
    s('2026-12-02T10:00:00', 5, 'learn-new.gp5'),
    s('2026-12-03T10:00:00', 20, 'done.gp5'),
    s('2026-06-01T10:00:00', 20, 'wish.gp5'),
  ];

  it('shows practiced songs and every song in progress, in status order', () => {
    const rows = songRows(lib, '2026-11-01', '2026-12-05');
    expect(rows.map((r) => r.path)).toEqual(['learn-new.gp5', 'learn-old.gp5', 'learn-never.gp5', 'done.gp5']);
    expect(rows[0]).toMatchObject({ minutes: 20, lastPracticed: '2026-12-02' });
    expect(rows[1]).toMatchObject({ minutes: 0, sessions: [], lastPracticed: '2026-10-01' });
  });

  it('flags songs in progress that rest too long', () => {
    expect(isStale('learning', '2026-11-20', '2026-12-05')).toBe(true);
    expect(isStale('learning', '2026-11-21', '2026-12-05')).toBe(false);
    expect(isStale('refresh', null, '2026-12-05')).toBe(true);
    expect(isStale('mastered', null, '2026-12-05')).toBe(false);
  });
});
