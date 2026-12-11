// Tuplets in the notation editor: notes of a voice played in another ratio (a triplet = 3 in the time of 2). On the
// alphaTab model a tuplet is `tupletNumerator` / `tupletDenominator` on each beat; alphaTab groups neighbouring beats
// of the same ratio itself. A bar that added up keeps adding up: the time a tuplet frees goes to rests after it, and
// dissolving one takes the time from the rests after it. A bar that didn't (e.g. triplets read as plain eighths) is
// left as it is, so making the tuplet is what fixes it. Times are `playbackDuration` ticks: needs a finished score.
import * as alphaTab from '@coderline/alphatab';
import { restsFor, ticksOf } from './edit';

type Beat = alphaTab.model.Beat;
type Voice = alphaTab.model.Voice;
type Duration = alphaTab.model.Duration;

/** Tuplets the editor offers: how many notes, in the time of how many. */
export const TUPLETS = [3, 5, 6, 7] as const;
export type TupletSize = (typeof TUPLETS)[number];

/** In the time of how many: 3 → 2, 5–7 → 4. */
export function tupletDenominator(n: number): number {
  return n === 3 ? 2 : n < 8 ? 4 : 8;
}

const isRest = (b: Beat) => b.isEmpty || b.notes.length === 0;
const plainTicks = (b: Beat) => ticksOf(b.duration, b.dots);
const ticksAs = (b: Beat, num: number, den: number) => (num > 0 ? (plainTicks(b) * den) / num : plainTicks(b));

function relink(voice: Voice) {
  voice.beats.forEach((b, i) => {
    b.index = i;
    b.voice = voice;
    b.previousBeat = voice.beats[i - 1] ?? null;
    b.nextBeat = voice.beats[i + 1] ?? null;
  });
}

function rest(d: Duration, num = -1, den = -1): Beat {
  const b = new alphaTab.model.Beat();
  b.duration = d;
  b.tupletNumerator = num;
  b.tupletDenominator = den;
  return b;
}

/** Length of the bar in ticks and how much its voice fills. */
function fill(voice: Voice): { bar: number; got: number } {
  const mb = voice.bar.masterBar;
  const bar = mb.timeSignatureNumerator * ticksOf(mb.timeSignatureDenominator as Duration);
  const got = voice.beats.reduce((t, b) => t + (b.isEmpty ? 0 : b.playbackDuration), 0);
  return { bar, got };
}

/**
 * The beats a tuplet edit works on: the marked ones (same voice and bar), else the selected beat's tuplet group if it
 * is in one, else the selected beat and the ones after it, `n` in all (fewer at the end of the bar).
 */
export function tupletBeats(voice: Voice, from: number, to: number | null, n: number): Beat[] {
  if (to !== null && to !== from) return voice.beats.slice(Math.min(from, to), Math.max(from, to) + 1);
  const beat = voice.beats[from];
  if (!beat) return [];
  if (beat.hasTuplet && beat.tupletGroup) return beat.tupletGroup.beats.filter((b) => b.voice === voice);
  return voice.beats.slice(from, from + n);
}

/** Changes the beats' ratio and lets the rests after the last one take up or give the difference. */
function setRatio(beats: Beat[], num: number, den: number): boolean {
  if (!beats.length) return false;
  const voice = beats[0].voice;
  const { bar, got } = fill(voice);
  const before = beats.reduce((t, b) => t + b.playbackDuration, 0);
  const after = beats.reduce((t, b) => t + ticksAs(b, num, den), 0);
  for (const b of beats) {
    b.tupletNumerator = num;
    b.tupletDenominator = den;
  }
  if (got !== bar) return true; // the bar didn't add up before: leave the rest to the bar check
  const last = beats[beats.length - 1].index;
  if (after < before) {
    voice.beats.splice(last + 1, 0, ...restsFor(before - after).map((d) => rest(d)));
  } else if (after > before) {
    // Take the time from plain rests right after it; if there are too few, the bar check will say so.
    const need = after - before;
    let j = last + 1;
    let have = 0;
    while (have < need && j < voice.beats.length && isRest(voice.beats[j]) && !voice.beats[j].hasTuplet) {
      have += voice.beats[j].playbackDuration;
      j++;
    }
    if (have >= need) voice.beats.splice(last + 1, j - last - 1, ...restsFor(have - need).map((d) => rest(d)));
  }
  relink(voice);
  return true;
}

/** Makes the beats an `n`-tuplet (3 = triplet). */
export function makeTuplet(beats: Beat[], n: number): boolean {
  return setRatio(beats, n, tupletDenominator(n));
}

/** Plays the beats in plain time again. */
export function dissolveTuplet(beats: Beat[]): boolean {
  return setRatio(beats.filter((b) => b.hasTuplet), -1, -1);
}

/**
 * For typing tuplet notes: turns the free plain rest at `at` into `n` tuplet rests of length `d` (the time of
 * `tupletDenominator(n)` of them; what is left of the rest stays rest). False if the rest is too short or not one.
 */
export function tupletRests(voice: Voice, at: number, d: Duration, n: number): boolean {
  const b = voice.beats[at];
  if (!b || !isRest(b) || b.hasTuplet || b.isEmpty) return false;
  const den = tupletDenominator(n);
  const need = ticksOf(d) * den;
  const have = b.playbackDuration;
  if (have < need) return false;
  voice.beats.splice(at, 1, ...Array.from({ length: n }, () => rest(d, n, den)), ...restsFor(have - need).map((x) => rest(x)));
  relink(voice);
  return true;
}
