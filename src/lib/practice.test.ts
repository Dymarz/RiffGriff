import { describe, expect, it } from 'vitest';
import { PracticeTimer } from './practice';

function clock(start = new Date('2026-12-04T19:30:00').getTime()) {
  let t = start;
  return { now: () => t, advance: (s: number) => (t += s * 1000) };
}

describe('PracticeTimer', () => {
  it('counts only time while playing', () => {
    const c = clock();
    const p = new PracticeTimer('a.gp4', c.now);
    c.advance(300); // browsing, not playing
    p.setPlaying(true, 80);
    c.advance(45);
    p.setPlaying(false, 80);
    c.advance(600); // paused
    p.setPlaying(true, 90);
    c.advance(45);
    expect(p.seconds).toBe(90);
    expect(p.sessions()).toEqual([{ song: 'a.gp4', date: '2026-12-04T19:30:00', minutes: 2, maxTempoPercent: 90 }]);
  });

  it('returns no session below one minute', () => {
    const c = clock();
    const p = new PracticeTimer('a.gp4', c.now);
    p.setPlaying(true, 100);
    c.advance(59);
    expect(p.sessions()).toEqual([]);
  });

  it('records max tempo only while playing', () => {
    const c = clock();
    const p = new PracticeTimer('a.gp4', c.now);
    p.noteTempo(150); // not playing: ignored
    p.setPlaying(true, 70);
    p.noteTempo(85);
    c.advance(120);
    expect(p.sessions()[0].maxTempoPercent).toBe(85);
  });

  it('ignores duplicate state changes', () => {
    const c = clock();
    const p = new PracticeTimer('a.gp4', c.now);
    p.setPlaying(true, 100);
    c.advance(30);
    p.setPlaying(true, 100);
    c.advance(30);
    p.setPlaying(false, 100);
    p.setPlaying(false, 100);
    expect(p.seconds).toBe(60);
  });
  it('stores the highest clean tempo only when one was confirmed', () => {
    const c = clock();
    const p = new PracticeTimer('a.gp4', c.now);
    p.setPlaying(true, 90);
    c.advance(120);
    expect(p.sessions()[0]).not.toHaveProperty('cleanTempoPercent');
    p.noteClean(75);
    p.noteClean(70);
    expect(p.sessions()[0]).toMatchObject({ maxTempoPercent: 90, cleanTempoPercent: 75 });
  });

  it('splits a session at midnight, so each day gets its own minutes (D11)', () => {
    const c = clock(new Date('2026-12-06T23:50:00').getTime()); // Sunday evening
    const p = new PracticeTimer('a.gp4', c.now);
    p.setPlaying(true, 80);
    c.advance(60 * 60); // until 00:50 on Monday
    expect(p.sessions()).toEqual([
      { song: 'a.gp4', date: '2026-12-06T23:50:00', minutes: 10, maxTempoPercent: 80 },
      { song: 'a.gp4', date: '2026-12-07T00:00:00', minutes: 50, maxTempoPercent: 80 },
    ]);
    p.setPlaying(false, 80);
    p.noteClean(75);
    const [a, b] = p.sessions();
    expect(a).not.toHaveProperty('cleanTempoPercent');
    expect(b.cleanTempoPercent).toBe(75);
  });

  it('a few seconds on the other side of midnight make no extra session', () => {
    const c = clock(new Date('2026-12-06T23:55:00').getTime());
    const p = new PracticeTimer('a.gp4', c.now);
    p.setPlaying(true, 80);
    c.advance(5 * 60 + 20);
    expect(p.sessions()).toEqual([{ song: 'a.gp4', date: '2026-12-06T23:55:00', minutes: 5, maxTempoPercent: 80 }]);
  });
});
