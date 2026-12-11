import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { barProblems, roundTrip, typeNote } from './edit';
import { dissolveTuplet, makeTuplet, tupletBeats, tupletRests } from './tuplets';

/** One guitar bar per entry, 2/4 (alphaTex counts strings from the highest). */
function score(bars: string[]) {
  const tex = `.
\\track "Guitar"
\\staff {score}
\\tuning (E4 B3 G3 D3 A2 E2)
\\ts 2 4
${bars.join(' | ')}`;
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, new alphaTab.Settings());
  return roundTrip(importer.readScore()).score;
}
const fresh = (s: alphaTab.model.Score) => roundTrip(s).score;
const voice = (s: alphaTab.model.Score, bar = 0) => s.tracks[0].staves[0].bars[bar].voices[0];
/** "duration[/n]:fret" per beat, "r" for a rest. */
const show = (v: alphaTab.model.Voice) =>
  v.beats.map((b) => `${b.duration}${b.hasTuplet ? '/' + b.tupletNumerator : ''}${b.notes.length ? ':' + b.notes.map((n) => n.fret).join(',') : 'r'}`).join(' ');

describe('tuplets', () => {
  it('fixes triplets read as plain eighths (the bar was too long)', () => {
    const s = score(['0.1.8 1.1.8 2.1.8 3.1.4']);
    expect(barProblems(s, 0)).toHaveLength(1);
    const v = voice(s);
    expect(makeTuplet(tupletBeats(v, 0, null, 3), 3)).toBe(true);
    const out = fresh(s);
    expect(show(voice(out))).toBe('8/3:0 8/3:1 8/3:2 4:3');
    expect(barProblems(out, 0)).toEqual([]);
  });

  it('keeps a bar that added up adding up: rests take the time and give it back', () => {
    const s = score(['0.1.8 1.1.8 2.1.8 r.8']);
    makeTuplet(tupletBeats(voice(s), 0, 2, 3), 3);
    let out = fresh(s);
    expect(show(voice(out))).toBe('8/3:0 8/3:1 8/3:2 8r 8r');
    expect(barProblems(out, 0)).toEqual([]);
    // Selected inside the tuplet: the whole group is dissolved.
    dissolveTuplet(tupletBeats(voice(out), 1, null, 3));
    out = fresh(out);
    expect(show(voice(out))).toBe('8:0 8:1 8:2 8r');
    expect(barProblems(out, 0)).toEqual([]);
  });

  it('makes quintuplets of sixteenths', () => {
    const s = score(['0.1.16 1.1.16 2.1.16 3.1.16 4.1.16 r.16 r.16 r.16']);
    makeTuplet(tupletBeats(voice(s), 0, null, 5), 5);
    const out = fresh(s);
    expect(voice(out).beats[0].tupletDenominator).toBe(4);
    expect(barProblems(out, 0)).toEqual([]);
  });

  it('types triplets into a rest', () => {
    const s = score(['r.4 r.4']);
    const v = voice(s);
    expect(tupletRests(v, 0, 8 as alphaTab.model.Duration, 3)).toBe(true);
    let r = typeNote(s, { track: 0, staff: 0, bar: 0, voice: 0, beat: 0, note: -1 }, 64, 8 as alphaTab.model.Duration)!;
    r = typeNote(s, r, 65, 8 as alphaTab.model.Duration)!;
    const out = fresh(s);
    expect(show(voice(out))).toBe('8/3:0 8/3:1 8/3r 4r');
    expect(barProblems(out, 0)).toEqual([]);
    // Too short a rest.
    expect(tupletRests(voice(out), 3, 4 as alphaTab.model.Duration, 3)).toBe(false);
  });
});
