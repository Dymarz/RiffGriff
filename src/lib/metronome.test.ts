import { describe, expect, it } from 'vitest';
import {
  barClicks,
  beatSeconds,
  clickLayout,
  currentTaps,
  cycleAccent,
  defaultAccents,
  groupingsFor,
  isAccent,
  normalizeMetronome,
  parseMeter,
  tapTempo,
  withGrouping,
  withMeter,
} from './metronome';

describe('normalizeMetronome', () => {
  it('fills defaults and clamps', () => {
    expect(normalizeMetronome(undefined)).toEqual({
      bpm: 80, meter: '4/4', grouping: [1, 1, 1, 1], accents: [3, 2, 2, 2], mainOnly: false, subdivision: 1, sound: 'click', volume: 80,
    });
    expect(normalizeMetronome({ bpm: 400, meter: '3/4' }).bpm).toBe(250);
    expect(normalizeMetronome({ bpm: 10.4, meter: '17/4', volume: 140 })).toMatchObject({ bpm: 30, meter: '4/4', volume: 100 });
  });
  it('reads the old form { bpm, beats }', () => {
    expect(normalizeMetronome({ bpm: 90, beats: 3 })).toMatchObject({ bpm: 90, meter: '3/4', accents: [3, 2, 2] });
    expect(normalizeMetronome({ bpm: 90, beats: 12 })).toMatchObject({ meter: '12/4' });
    expect(normalizeMetronome({ bpm: 90, beats: 1 })).toMatchObject({ meter: '1/4', accents: [2] }); // "no accent"
  });
  it('drops accents and groupings that do not fit the time signature', () => {
    expect(normalizeMetronome({ meter: '3/4', accents: [3, 2] }).accents).toEqual([3, 2, 2]);
    expect(normalizeMetronome({ meter: '7/8', grouping: [3, 3, 1] }).grouping).toEqual([2, 2, 3]);
    expect(normalizeMetronome({ meter: '7/8', grouping: [3, 2, 2] }).grouping).toEqual([3, 2, 2]);
    expect(normalizeMetronome({ sound: 'gong', subdivision: 5 })).toMatchObject({ sound: 'click', subdivision: 1 });
  });
});

describe('time signatures', () => {
  it('parses n/4 and n/8', () => {
    expect(parseMeter('7/8')).toEqual({ n: 7, d: 8 });
    expect(parseMeter('4/2')).toBeNull();
    expect(parseMeter('0/4')).toBeNull();
  });
  it('offers groupings, the usual one first', () => {
    expect(groupingsFor({ n: 6, d: 8 })).toEqual([[3, 3]]);
    expect(groupingsFor({ n: 7, d: 8 })[0]).toEqual([2, 2, 3]);
    expect(groupingsFor({ n: 10, d: 8 })).toEqual([[3, 3, 2, 2]]);
    expect(groupingsFor({ n: 11, d: 8 })).toEqual([[3, 3, 3, 2]]);
    expect(groupingsFor({ n: 5, d: 4 })).toEqual([[3, 2], [2, 3]]);
  });
  it('accents the first beat, then group starts in x/8', () => {
    expect(defaultAccents({ n: 4, d: 4 }, [1, 1, 1, 1])).toEqual([3, 2, 2, 2]);
    expect(defaultAccents({ n: 7, d: 8 }, [2, 2, 3])).toEqual([3, 1, 2, 1, 2, 1, 1]);
  });
  it('resets accents with a new time signature or grouping', () => {
    const s = withMeter(normalizeMetronome({ bpm: 100, sound: 'wood' }), '7/8');
    expect(s).toMatchObject({ bpm: 100, sound: 'wood', meter: '7/8', grouping: [2, 2, 3] });
    expect(withGrouping(s, [3, 2, 2]).accents).toEqual([3, 1, 1, 2, 1, 2, 1]);
  });
  it('cycles accent levels', () => {
    expect([3, 2, 1, 0].map((l) => cycleAccent(l as 0 | 1 | 2 | 3))).toEqual([2, 1, 0, 3]);
  });
});

describe('barClicks', () => {
  it('clicks quarter notes in x/4, with soft subdivisions', () => {
    const { clicks, seconds } = barClicks(normalizeMetronome({ bpm: 120, meter: '3/4', subdivision: 2 }));
    expect(seconds).toBe(1.5);
    expect(clicks.map((c) => [c.at, c.level])).toEqual([[0, 3], [0.25, 'sub'], [0.5, 2], [0.75, 'sub'], [1, 2], [1.25, 'sub']]);
  });
  it('counts the tempo in quarter notes also in x/8', () => {
    const { clicks, seconds } = barClicks(normalizeMetronome({ bpm: 120, meter: '6/8' }));
    expect(seconds).toBe(1.5); // six eighths at 120 quarters per minute
    expect(clicks.map((c) => c.at)).toEqual([0, 0.25, 0.5, 0.75, 1, 1.25]);
    expect(clicks.map((c) => c.level)).toEqual([3, 1, 1, 2, 1, 1]);
  });
  it('keeps silent beats in place and can click only the main beats', () => {
    const s = normalizeMetronome({ meter: '7/8', mainOnly: true });
    expect(barClicks(s).clicks.map((c) => c.level)).toEqual([3, 0, 2, 0, 2, 0, 0]);
    expect(barClicks({ ...s, mainOnly: false, accents: [3, 0, 2, 1, 2, 1, 1] }).clicks).toHaveLength(7);
  });
  it('knows which changes move the clicks', () => {
    const s = normalizeMetronome({ meter: '4/4' });
    expect(clickLayout({ ...s, bpm: 200, accents: [0, 0, 0, 3] })).toBe(clickLayout(s));
    expect(clickLayout({ ...s, subdivision: 3 })).not.toBe(clickLayout(s));
    expect(clickLayout(withMeter(s, '6/8'))).not.toBe(clickLayout(s));
  });
});

describe('tapTempo', () => {
  it('needs two taps', () => {
    expect(tapTempo([])).toBeNull();
    expect(tapTempo([1000])).toBeNull();
  });
  it('averages the intervals', () => {
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0, 480, 1000, 1500])).toBe(120);
  });
  it('uses only the last four intervals', () => {
    expect(tapTempo([0, 1000, 2000, 2500, 3000, 3500, 4000])).toBe(120);
  });
  it('starts over after a pause', () => {
    expect(currentTaps([0, 500, 5000, 5600])).toEqual([5000, 5600]);
    expect(tapTempo([0, 500, 5000, 5600])).toBe(100);
    expect(tapTempo([0, 500, 5000])).toBeNull();
  });
});

describe('beats', () => {
  it('accents the first beat of each bar', () => {
    expect([0, 1, 2, 3, 4].map((n) => isAccent(n, 4))).toEqual([true, false, false, false, true]);
    expect(isAccent(0, 1)).toBe(false);
  });
  it('converts BPM to seconds', () => {
    expect(beatSeconds(120)).toBe(0.5);
  });
});
