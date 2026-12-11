import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { barProblems, roundTrip } from './edit';
import { fitLength, moveToVoice, sameTimeIn, tidyVoices, writeAt } from './voices';

/** A guitar piece in 3/4 (alphaTex counts strings from the highest: 6 = low E). */
function score(bars: string[]) {
  const tex = `.
\\track "Guitar"
\\staff {score}
\\tuning (E4 B3 G3 D3 A2 E2)
\\ts 3 4
${bars.join(' | ')}`;
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, new alphaTab.Settings());
  return roundTrip(importer.readScore()).score;
}

const fresh = (s: alphaTab.model.Score) => {
  tidyVoices(s);
  return roundTrip(s).score;
};
const voice = (s: alphaTab.model.Score, bar: number, v: number) => s.tracks[0].staves[0].bars[bar].voices[v];
/** "duration[.]:frets" per beat, "r" for a rest. */
const show = (v: alphaTab.model.Voice | undefined) =>
  !v || v.beats.every((b) => b.isEmpty) ? '-' : v.beats.map((b) => `${b.duration}${b.dots ? '.' : ''}${b.notes.length ? ':' + b.notes.map((n) => n.fret).join('/') : 'r'}`).join(' ');

describe('second voice', () => {
  it('moves the bass of a chord into voice 2 and fills the bar with rests', () => {
    const s = score(['(0.6 3.1).4 0.2.4 0.3.4', '0.2.2{d}']);
    const r = moveToVoice(s, { track: 0, staff: 0, bar: 0, voice: 0, beat: 0, note: 0 }, 1)!;
    expect(r).toMatchObject({ voice: 1, beat: 0 });
    const out = fresh(s);
    expect(show(voice(out, 0, 0))).toBe('4:3 4:0 4:0');
    expect(show(voice(out, 0, 1))).toBe('4:0 4r 4r');
    expect(show(voice(out, 1, 1))).toBe('-'); // the other bars' voice 2 stays empty
    expect(barProblems(out, 0)).toEqual([]);
  });

  it('gives a note in voice 2 its own length, the rests make room', () => {
    const s = score(['(0.6 3.1).4 0.2.4 0.3.4']);
    moveToVoice(s, { track: 0, staff: 0, bar: 0, voice: 0, beat: 0, note: 0 }, 1);
    const s2 = fresh(s);
    expect(fitLength(voice(s2, 0, 1).beats[0], { duration: 2 as alphaTab.model.Duration, dots: 1 })).toBe(true);
    const out = fresh(s2);
    expect(show(voice(out, 0, 1))).toBe('2.:0');
    expect(barProblems(out, 0)).toEqual([]);
    // Longer than the bar: no room.
    expect(fitLength(voice(out, 0, 1).beats[0], { duration: 1 as alphaTab.model.Duration, dots: 0 })).toBe(false);
  });

  it('moves the length along when asked for one, and back into voice 1 as a chord', () => {
    const s = score(['(0.6 3.1).4 0.2.4 0.3.4']);
    moveToVoice(s, { track: 0, staff: 0, bar: 0, voice: 0, beat: 0, note: 0 }, 1, { duration: 2 as alphaTab.model.Duration, dots: 1 });
    const s2 = fresh(s);
    expect(show(voice(s2, 0, 1))).toBe('2.:0');
    moveToVoice(s2, { track: 0, staff: 0, bar: 0, voice: 1, beat: 0, note: 0 }, 0);
    const back = fresh(s2);
    expect(show(voice(back, 0, 0))).toBe('4:3/0 4:0 4:0');
    expect(show(voice(back, 0, 1))).toBe('-'); // only rests left: empty again
  });

  it('writes into voice 2 at a time, splitting the rests', () => {
    const s = score(['0.1.4 0.2.4 0.3.4']);
    const sel = sameTimeIn(s, { track: 0, staff: 0, bar: 0, voice: 0, beat: 1, note: 0 }, 1)!;
    expect(sel).toMatchObject({ voice: 1, beat: 1, note: -1 }); // a rest starting at the second beat
    const r = writeAt(voice(s, 0, 1), 960, { duration: 4 as alphaTab.model.Duration, dots: 0 }, 40)!; // low E at beat 2
    expect(r).toMatchObject({ voice: 1, beat: 1 });
    const out = fresh(s);
    expect(show(voice(out, 0, 1))).toBe('4r 4:0 4r');
    expect(barProblems(out, 0)).toEqual([]);
  });

  it('refuses a place where a note of that voice is still sounding', () => {
    const s = score(['(0.6 3.1).4 0.2.4 0.3.4']);
    moveToVoice(s, { track: 0, staff: 0, bar: 0, voice: 0, beat: 0, note: 0 }, 1, { duration: 2 as alphaTab.model.Duration, dots: 0 });
    const s2 = fresh(s);
    expect(moveToVoice(s2, { track: 0, staff: 0, bar: 0, voice: 0, beat: 1, note: 0 }, 1)).toBeNull(); // the half note still sounds
    expect(moveToVoice(s2, { track: 0, staff: 0, bar: 0, voice: 0, beat: 2, note: 0 }, 1)).not.toBeNull();
  });
});
