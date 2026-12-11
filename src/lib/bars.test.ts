import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { copyBars, deleteBars, insertClip, insertEmptyBars, overwriteClip } from './bars';
import { barProblems, roundTrip } from './edit';

/** Two tracks in 3/4, bar n has the open-string fret n (track 1) and n + 10 (track 2) as its first note. */
function score(bars = 4) {
  const one = (off: number) => Array.from({ length: bars }, (_, i) => `${i + off}.1.4 0.2.4 0.3.4`).join(' | ');
  const tex = `.
\\track "A"
\\staff {tabs}
\\tuning (E4 B3 G3 D3 A2 E2)
\\ts 3 4
${one(1)}
\\track "B"
\\staff {tabs}
\\tuning (E4 B3 G3 D3 A2 E2)
\\ts 3 4
${one(11)}`;
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, new alphaTab.Settings());
  return roundTrip(importer.readScore()).score;
}

/** The first fret of each bar of a track (0 for a bar of rests). */
const frets = (s: alphaTab.model.Score, track = 0) =>
  s.tracks[track].staves[0].bars.map((b) => b.voices[0].beats[0].notes[0]?.fret ?? 0);

/** Exported and read back, as the editor does after each edit. */
const saved = (s: alphaTab.model.Score) => roundTrip(s).score;

describe('bars', () => {
  it('inserts empty bars filled with rests in every track', () => {
    const r = insertEmptyBars(score(), 2);
    const s = saved(r.score);
    expect(frets(s)).toEqual([1, 2, 0, 3, 4]);
    expect(frets(s, 1)).toEqual([11, 12, 0, 13, 14]);
    expect(s.masterBars[2].timeSignatureNumerator).toBe(3);
    expect(barProblems(s, 0)).toEqual([]);
    expect(r.from).toEqual([0, 1, null, 2, 3]);
    expect(r.select).toBe(2);
  });

  it('inserts at the start and at the end', () => {
    expect(frets(saved(insertEmptyBars(score(), 0).score))).toEqual([0, 1, 2, 3, 4]);
    expect(frets(saved(insertEmptyBars(score(), 4, 2).score))).toEqual([1, 2, 3, 4, 0, 0]);
  });

  it('copies bars and pastes them in between', () => {
    const s = score();
    const clip = copyBars(s, 0, 1);
    const r = insertClip(s, 3, clip);
    const out = saved(r.score);
    expect(frets(out)).toEqual([1, 2, 3, 1, 2, 4]);
    expect(frets(out, 1)).toEqual([11, 12, 13, 11, 12, 14]);
    expect(r.from).toEqual([0, 1, 2, null, null, 3]);
    expect(barProblems(out, 0)).toEqual([]);
  });

  it('pastes the same clip twice (fresh ids each time)', () => {
    const s = score();
    const clip = copyBars(s, 1, 1);
    const once = saved(insertClip(s, 4, clip).score);
    const twice = saved(insertClip(once, 5, clip).score);
    expect(frets(twice)).toEqual([1, 2, 3, 4, 2, 2]);
  });

  it('pastes into a file with fewer tracks: the missing staff gets rests', () => {
    const clip = copyBars(score(), 0, 0);
    clip.bars = [clip.bars[0]];
    expect(frets(saved(insertClip(score(), 1, clip).score), 1)).toEqual([11, 0, 12, 13, 14]);
  });

  it('overwrites bars and adds the rest at the end', () => {
    const s = score();
    const clip = copyBars(s, 0, 1);
    const r = overwriteClip(s, 3, clip);
    expect(frets(saved(r.score))).toEqual([1, 2, 3, 1, 2]);
    expect(r.from).toEqual([0, 1, 2, 3, null]);
    expect(r.changed).toEqual([3]);
  });

  it('deletes bars of every track, never all of them', () => {
    const r = deleteBars(score(), 1, 2)!;
    expect(frets(saved(r.score))).toEqual([1, 4]);
    expect(frets(saved(r.score), 1)).toEqual([11, 14]);
    expect(r.from).toEqual([0, 3]);
    expect(r.select).toBe(1);
    expect(deleteBars(score(), 0, 3)).toBeNull();
    expect(deleteBars(score(), 3, 3)!.select).toBe(2);
  });

  it('keeps a repeat that loses its edge bars, and a marker', () => {
    const s = score(6);
    s.masterBars[1].isRepeatStart = true;
    s.masterBars[3].repeatCount = 2;
    s.masterBars[1].section = Object.assign(new alphaTab.model.Section(), { text: 'Verse', marker: '' });
    const lostEnd = saved(deleteBars(s, 3, 3)!.score);
    expect(lostEnd.masterBars[2].repeatCount).toBe(2);
    const lostStart = saved(deleteBars(s, 1, 1)!.score);
    expect(lostStart.masterBars[1].isRepeatStart).toBe(true);
    expect(lostStart.masterBars[1].section?.text).toBe('Verse');
    const whole = saved(deleteBars(s, 1, 3)!.score);
    expect(whole.masterBars.some((m) => m.isRepeatStart || m.repeatCount > 0)).toBe(false);
  });

  it('copies a whole repeat with its signs, part of one without, never markers', () => {
    const s = score(6);
    s.masterBars[1].isRepeatStart = true;
    s.masterBars[2].repeatCount = 3;
    s.masterBars[1].section = Object.assign(new alphaTab.model.Section(), { text: 'Verse', marker: '' });
    const whole = saved(insertClip(s, 6, copyBars(s, 1, 2)).score);
    expect(whole.masterBars[6].isRepeatStart).toBe(true);
    expect(whole.masterBars[7].repeatCount).toBe(3);
    expect(whole.masterBars[6].section).toBeNull();
    const part = saved(insertClip(s, 6, copyBars(s, 2, 3)).score);
    expect(part.masterBars[6].repeatCount).toBe(0);
  });
});
