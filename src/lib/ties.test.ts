import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { roundTrip } from './edit';
import { moveToString } from './edit';
import { beatsBetween, isSlurred, slurPair, tidyHammerPulls, tiedTo, toggleSlur, toggleTie } from './ties';

/** Guitar in 2/4 (alphaTex counts strings from the highest). */
function score(bars: string[]) {
  const tex = `.
\\track "Guitar"
\\staff {score tabs}
\\tuning (E4 B3 G3 D3 A2 E2)
\\ts 2 4
${bars.join(' | ')}`;
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, new alphaTab.Settings());
  return roundTrip(importer.readScore()).score;
}
const fresh = (s: alphaTab.model.Score) => roundTrip(s).score;
const beats = (s: alphaTab.model.Score, bar: number) => s.tracks[0].staves[0].bars[bar].voices[0].beats;
const at = (bar: number, beat: number, note = 0) => ({ track: 0, staff: 0, bar, voice: 0, beat, note });

describe('ties', () => {
  it('ties a note to the same pitch in the next beat and takes it away again', () => {
    const s = score(['3.2.4 3.2.4', '0.1.2']);
    expect(toggleTie(s, at(0, 0))).not.toBeNull();
    let out = fresh(s);
    expect(beats(out, 0)[1].notes[0].isTieDestination).toBe(true);
    expect(tiedTo(beats(out, 0)[0].notes[0])).not.toBeNull();
    toggleTie(out, at(0, 0));
    out = fresh(out);
    expect(beats(out, 0)[1].notes[0].isTieDestination).toBe(false);
  });

  it('carries a note over the bar line into a rest, on the same string', () => {
    const s = score(['r.4 7.3.4', 'r.2']);
    toggleTie(s, at(0, 1));
    const out = fresh(s);
    const n = beats(out, 1)[0].notes[0];
    expect(n.isTieDestination).toBe(true);
    expect([n.string, n.fret]).toEqual([4, 7]);
  });

  it('adds the pitch to a chord in the next beat', () => {
    const s = score(['6.2.4 (0.1 0.3).4']);
    toggleTie(s, at(0, 0));
    const out = fresh(s);
    expect(beats(out, 0)[1].notes).toHaveLength(3);
    expect(beats(out, 0)[1].notes.some((n) => n.isTieDestination && n.fret === 6 && n.string === 5)).toBe(true);
  });
});

describe('slurs', () => {
  it('slurs marked notes across a bar line and takes it away', () => {
    const s = score(['0.1.4 1.1.4', '3.1.4 5.1.4']);
    const span = beatsBetween(s, at(0, 1), at(1, 1));
    expect(span).toHaveLength(3);
    expect(toggleSlur(span)).toBe(true);
    let out = fresh(s);
    const again = beatsBetween(out, at(1, 1), at(0, 1)); // either order
    expect(isSlurred(again)).toBe(true);
    expect(beats(out, 0)[0].isLegatoOrigin).toBe(false);
    toggleSlur(again);
    out = fresh(out);
    expect(isSlurred(beatsBetween(out, at(0, 1), at(1, 1)))).toBe(false);
  });

  it('slurs the selected note to the next one, not from or to a rest', () => {
    const s = score(['0.1.4 1.1.4', 'r.2']);
    expect(toggleSlur(slurPair(s, at(0, 0)))).toBe(true);
    expect(toggleSlur(slurPair(s, at(0, 1)))).toBe(false); // the next beat is a rest
  });
});

describe('hammer-ons and pull-offs', () => {
  it('makes a slur on one string a hammer-on and a pull-off, and plain again', () => {
    const s = score(['5.3.8 7.3.8 5.3.8 0.1.8']);
    expect(toggleSlur(beatsBetween(s, at(0, 0), at(0, 3)))).toBe(true);
    let out = fresh(s);
    const b = beats(out, 0);
    expect(b.map((x) => x.notes[0].isHammerPullOrigin)).toEqual([true, true, false, false]);
    expect(b[0].notes[0].hammerPullDestination).toBe(b[1].notes[0]);
    toggleSlur(beatsBetween(out, at(0, 0), at(0, 3)));
    out = fresh(out);
    expect(beats(out, 0).map((x) => x.notes[0].isHammerPullOrigin)).toEqual([false, false, false, false]);
  });

  it('drops a hammer-on when a note moves to another string', () => {
    const s = score(['5.2.4 7.2.4']); // E on the B string, then F#
    toggleSlur(slurPair(s, at(0, 0)));
    const out = fresh(s);
    expect(moveToString(beats(out, 0)[1].notes[0], 3)).toBe(true); // F# on the G string
    tidyHammerPulls(out);
    const back = fresh(out);
    expect(beats(back, 0)[0].notes[0].isHammerPullOrigin).toBe(false);
    expect(beats(back, 0)[0].isLegatoOrigin).toBe(true); // the slur stays
  });
});
