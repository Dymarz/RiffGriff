import { describe, expect, it } from 'vitest';
import {
  addDays,
  currentStreak,
  formatMinutes,
  intensity,
  minutesByDay,
  monthMinutes,
  monthWeeks,
  sessionsOnDay,
  weekMinutes,
  weekdayIndex,
} from './history';
import type { Session } from './library';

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
