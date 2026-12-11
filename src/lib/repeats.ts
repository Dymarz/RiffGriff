// Repeat signs and voltas (alternate endings) on the score's master bars, for the editor's panel. A repeat runs from a
// bar with `isRepeatStart` (or the start of the piece / the bar after the previous repeat) to a bar with `repeatCount`
// (how often it is played in all). Voltas are bit masks in `alternateEndings` (bit 0 = "1."), on the last bars of the
// repeat and the bars right after it. The play order comes from alphaTab's own MIDI generator, so it is what plays.
import * as alphaTab from '@coderline/alphatab';

type Score = alphaTab.model.Score;

export interface Repeat {
  /** First and last bar (0-based, inclusive). */
  from: number;
  to: number;
  /** How often it is played in all (2 = once again). */
  count: number;
  /** Last bar of the voltas after the repeat (`to` if there are none). */
  voltasTo: number;
}

export const MAX_REPEAT = 8;

/** The repeats of the piece, in order. A repeat start without an end is left out. */
export function repeats(score: Score): Repeat[] {
  const out: Repeat[] = [];
  const mbs = score.masterBars;
  let start = 0;
  for (let i = 0; i < mbs.length; i++) {
    if (mbs[i].isRepeatStart) start = i;
    if (mbs[i].repeatCount > 0) {
      let v = i;
      while (v + 1 < mbs.length && mbs[v + 1].alternateEndings !== 0 && !mbs[v + 1].isRepeatStart) v++;
      out.push({ from: start, to: i, count: mbs[i].repeatCount, voltasTo: v });
      start = v + 1;
    }
  }
  return out;
}

/** The repeat a bar belongs to (inside it or one of its voltas after it). */
export function repeatAt(score: Score, bar: number): Repeat | null {
  return repeats(score).find((r) => r.from <= bar && bar <= r.voltasTo) ?? null;
}

/**
 * The repeat whose voltas the bars `from`–`to` could be: they reach its last bar or lie after it (up to the bar after
 * its voltas), without its first bar.
 */
export function voltaRepeat(score: Score, from: number, to: number): Repeat | null {
  return repeats(score).find((r) => from > r.from && to >= r.to && to <= r.voltasTo + 1) ?? null;
}

/** Repeats bars `from`–`to` `count` times in all. False if that overlaps another repeat (or its voltas). */
export function setRepeat(score: Score, from: number, to: number, count = 2): boolean {
  if (from > to || to >= score.masterBars.length) return false;
  if (repeats(score).some((r) => r.from <= to && from <= r.voltasTo && !(r.from === from && r.to === to))) return false;
  score.masterBars.forEach((mb, i) => {
    if (i > from && i <= to) mb.isRepeatStart = false; // a start without an end inside
  });
  score.masterBars[from].isRepeatStart = true;
  score.masterBars[to].repeatCount = Math.max(2, Math.min(MAX_REPEAT, count));
  return true;
}

/** Changes how often a repeat is played; voltas above the new count go. */
export function setRepeatCount(score: Score, r: Repeat, count: number): boolean {
  const n = Math.max(2, Math.min(MAX_REPEAT, count));
  if (n === r.count) return false;
  score.masterBars[r.to].repeatCount = n;
  const keep = (1 << n) - 1;
  for (let i = r.from; i <= r.voltasTo; i++) score.masterBars[i].alternateEndings &= keep;
  return true;
}

/** Takes the repeat and its voltas away (the bars stay). */
export function removeRepeat(score: Score, r: Repeat) {
  score.masterBars[r.from].isRepeatStart = false;
  score.masterBars[r.to].repeatCount = 0;
  for (let i = r.from; i <= r.voltasTo; i++) score.masterBars[i].alternateEndings = 0;
}

/** The volta numbers (1-based) of a bar. */
export function voltasOf(score: Score, bar: number): number[] {
  const mask = score.masterBars[bar]?.alternateEndings ?? 0;
  const out: number[] = [];
  for (let n = 1; n <= MAX_REPEAT; n++) if (mask & (1 << (n - 1))) out.push(n);
  return out;
}

/** Makes bars `from`–`to` volta `n` (1-based), or takes `n` off them if they all are already. */
export function toggleVolta(score: Score, from: number, to: number, n: number) {
  const bit = 1 << (n - 1);
  const mbs = score.masterBars.slice(from, to + 1);
  const all = mbs.every((mb) => mb.alternateEndings & bit);
  for (const mb of mbs) mb.alternateEndings = all ? mb.alternateEndings & ~bit : mb.alternateEndings | bit;
}

/** The bars as they are played (0-based master bar indexes), with repeats, voltas and jumps. */
export function playOrder(score: Score): number[] {
  const midi = new alphaTab.midi.MidiFile();
  const gen = new alphaTab.midi.MidiFileGenerator(score, new alphaTab.Settings(), new alphaTab.midi.AlphaSynthMidiFileHandler(midi));
  gen.generate();
  return gen.tickLookup.masterBars.map((m) => m.masterBar.index);
}

/** [0,1,2,3,0,1,4] → "1–4, 1–2, 5": runs of bars played one after another, 1-based. */
export function orderText(order: number[]): string {
  const runs: string[] = [];
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1] === order[j] + 1) j++;
    runs.push(i === j ? `${order[i] + 1}` : `${order[i] + 1}–${order[j] + 1}`);
    i = j + 1;
  }
  return runs.join(', ');
}
