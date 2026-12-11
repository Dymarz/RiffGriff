// Whole bars in the notation editor: copy, paste, overwrite, insert empty ones, delete. Bars are the same in every
// track (a master bar plus one bar per staff), so these always work on all tracks. They work on alphaTab's JSON form
// of the score (nested Maps) and build a new Score from it; the editor then exports it and reads it back like any
// other edit. Each result also says where every bar came from (`from`), so data kept per bar (checked bars,
// practice sections) can follow (see barmap.ts).
import * as alphaTab from '@coderline/alphatab';
import { restsFor, ticksOf } from './edit';

type Score = alphaTab.model.Score;
type Obj = Map<string, unknown>;

/** Copied bars: master bars and, per track and staff, the staff's bars (alphaTab's JSON form). */
export interface Clip {
  masterBars: Obj[];
  /** [track][staff][bar] */
  bars: Obj[][][];
}

export interface BarsResult {
  score: Score;
  /** For each bar of the new score: its index in the old one, or null for a new bar. */
  from: (number | null)[];
  /** Bars (new indexes) whose notes were replaced: checks of them no longer hold. */
  changed: number[];
  /** The bar to select afterwards. */
  select: number;
}

const J = alphaTab.model.JsonConverter;

function toJs(score: Score): Obj {
  return J.scoreToJsObject(score)!;
}

function fromJs(o: Obj): Score {
  return J.jsObjectToScore(o, new alphaTab.Settings());
}

const list = (o: Obj, key: string) => (o.get(key) as Obj[] | undefined) ?? [];
const masterBarsOf = (o: Obj) => list(o, 'masterbars');
const stavesOf = (o: Obj) => list(o, 'tracks').map((tr) => list(tr, 'staves'));
const barsOf = (staff: Obj) => list(staff, 'bars');

/** A deep copy with fresh ids for bars, voices, beats and notes (the Guitar Pro file links them by id). */
function freshBar(bar: Obj, chords: Obj | undefined): Obj {
  const b = structuredClone(bar);
  b.set('id', new alphaTab.model.Bar().id);
  for (const v of list(b, 'voices')) {
    v.set('id', new alphaTab.model.Voice().id);
    for (const beat of list(v, 'beats')) {
      beat.set('id', new alphaTab.model.Beat().id);
      // A chord diagram of another file isn't there.
      if (beat.has('chordid') && !(chords instanceof Map && chords.has(beat.get('chordid') as string))) beat.delete('chordid');
      for (const n of list(beat, 'notes')) n.set('id', new alphaTab.model.Note().id);
    }
  }
  return b;
}

/** Repeat signs, endings, jumps and markers stay behind: only complete repeats inside the copied bars come along. */
function cleanMasterBars(mbs: Obj[]): Obj[] {
  const out = mbs.map((m) => structuredClone(m));
  let open: number | null = null;
  let completeEnd = false;
  out.forEach((m, i) => {
    m.delete('section');
    m.delete('directions');
    m.delete('isanacrusis');
    if (m.get('isrepeatstart')) open = i;
    if (((m.get('repeatcount') as number) ?? 0) > 0) {
      if (open === null) m.set('repeatcount', 0);
      else completeEnd = true;
      open = null;
    }
  });
  if (open !== null) out[open].set('isrepeatstart', false);
  if (!completeEnd) out.forEach((m) => m.set('alternateendings', 0));
  return out;
}

/** Copies bars `from`…`to` (inclusive) of every track. */
export function copyBars(score: Score, from: number, to: number): Clip {
  const o = toJs(score);
  return {
    masterBars: cleanMasterBars(masterBarsOf(o).slice(from, to + 1)),
    bars: stavesOf(o).map((staves) => staves.map((st) => barsOf(st).slice(from, to + 1).map((b) => structuredClone(b)))),
  };
}

/** A bar of rests filling the time signature, with as many (empty) voices as `like`. */
function emptyBar(like: Obj, mb: Obj): Obj {
  const ticks = ticksOf(mb.get('timesignaturedenominator') as alphaTab.model.Duration) * (mb.get('timesignaturenumerator') as number);
  const bar = new Map<string, unknown>();
  for (const k of ['clef', 'clefottava', 'keysignature', 'keysignaturetype']) if (like.has(k)) bar.set(k, like.get(k));
  const voices = list(like, 'voices').map((_, i) => {
    const beats =
      i === 0
        ? restsFor(ticks).map((d) => new Map<string, unknown>([['duration', d]]))
        : [new Map<string, unknown>([['duration', 4], ['isempty', true]])];
    return new Map<string, unknown>([['beats', beats]]);
  });
  bar.set('voices', voices.length ? voices : [new Map([['beats', restsFor(ticks).map((d) => new Map([['duration', d]]))]])]);
  return freshBar(bar, undefined);
}

/** A new master bar with the time signature and feel of `like`, nothing else. */
function plainMasterBar(like: Obj): Obj {
  const m = new Map<string, unknown>();
  for (const k of ['timesignaturenumerator', 'timesignaturedenominator', 'timesignaturecommon', 'tripletfeel', 'isfreetime']) {
    if (like.has(k)) m.set(k, like.get(k));
  }
  return m;
}

const identity = (n: number) => Array.from({ length: n }, (_, i) => i as number | null);

/** Inserts `count` empty bars before bar `at` (at = number of bars: at the end). */
export function insertEmptyBars(score: Score, at: number, count = 1): BarsResult {
  const o = toJs(score);
  const mbs = masterBarsOf(o);
  const ref = Math.min(Math.max(at - 1, 0), mbs.length - 1); // the bar before (or the first one)
  const likeIdx = at > 0 ? ref : 0;
  mbs.splice(at, 0, ...Array.from({ length: count }, () => plainMasterBar(mbs[likeIdx])));
  for (const staves of stavesOf(o)) {
    for (const st of staves) {
      const bars = barsOf(st);
      const like = bars[likeIdx];
      bars.splice(at, 0, ...Array.from({ length: count }, () => emptyBar(like, mbs[at])));
    }
  }
  const from = identity(score.masterBars.length);
  from.splice(at, 0, ...Array<null>(count).fill(null));
  return { score: fromJs(o), from, changed: [], select: at };
}

/** The clip's bars of a staff, or empty bars if the clip has no such track or staff. */
function clipBars(clip: Clip, track: number, staff: number, like: Obj, chords: Obj | undefined): Obj[] {
  const src = clip.bars[track]?.[staff];
  return clip.masterBars.map((mb, i) => (src?.[i] ? freshBar(src[i], chords) : emptyBar(like, mb)));
}

/** Inserts the clip's bars before bar `at`. */
export function insertClip(score: Score, at: number, clip: Clip): BarsResult {
  const o = toJs(score);
  const mbs = masterBarsOf(o);
  const n = clip.masterBars.length;
  const likeIdx = Math.min(Math.max(at - 1, 0), mbs.length - 1);
  mbs.splice(at, 0, ...clip.masterBars.map((m) => structuredClone(m)));
  stavesOf(o).forEach((staves, t) =>
    staves.forEach((st, s) => {
      const bars = barsOf(st);
      bars.splice(at, 0, ...clipBars(clip, t, s, bars[likeIdx], st.get('chords') as Obj | undefined));
    }),
  );
  const from = identity(score.masterBars.length);
  from.splice(at, 0, ...Array<null>(n).fill(null));
  return { score: fromJs(o), from, changed: [], select: at };
}

/**
 * Writes the clip's bars over the bars from `at` on (bars past the end are added). The replaced bars keep their repeat
 * signs, endings, jumps and markers; notes, time signature and tempo changes come from the clip.
 */
export function overwriteClip(score: Score, at: number, clip: Clip): BarsResult {
  const o = toJs(score);
  const mbs = masterBarsOf(o);
  const n = clip.masterBars.length;
  const old = mbs.length;
  clip.masterBars.forEach((cm, i) => {
    const target = mbs[at + i];
    if (!target) return void mbs.push(structuredClone(cm));
    for (const k of ['timesignaturenumerator', 'timesignaturedenominator', 'timesignaturecommon', 'tripletfeel', 'isfreetime', 'tempoautomations']) {
      if (cm.has(k)) target.set(k, structuredClone(cm.get(k)));
      else target.delete(k);
    }
  });
  stavesOf(o).forEach((staves, t) =>
    staves.forEach((st, s) => {
      const bars = barsOf(st);
      const fresh = clipBars(clip, t, s, bars[Math.min(at, bars.length - 1)], st.get('chords') as Obj | undefined);
      bars.splice(at, Math.min(n, bars.length - at), ...fresh);
    }),
  );
  const from = identity(old);
  for (let i = old; i < at + n; i++) from.push(null);
  const changed = Array.from({ length: Math.min(n, old - at) }, (_, i) => at + i);
  return { score: fromJs(o), from, changed, select: at };
}

/**
 * Deletes bars `from`…`to` of every track. A repeat that only loses its first or last bars keeps its signs (they move
 * to the nearest bar left), and so do a marker and the tempo of the deleted bars. Null if no bar would be left.
 */
export function deleteBars(score: Score, from: number, to: number): BarsResult | null {
  const o = toJs(score);
  const mbs = masterBarsOf(o);
  if (from <= 0 && to >= mbs.length - 1) return null;
  const after = mbs[to + 1];
  const before = mbs[from - 1];
  let start: number | null = null; // repeat start in force at a bar
  const startAt: (number | null)[] = mbs.map((m, i) => {
    if (m.get('isrepeatstart')) start = i;
    const s = start;
    if (((m.get('repeatcount') as number) ?? 0) > 0) start = null;
    return s;
  });
  for (let i = from; i <= to; i++) {
    const m = mbs[i];
    const count = (m.get('repeatcount') as number) ?? 0;
    // The end of a repeat that starts before the deleted bars moves to the bar before them.
    if (count > 0 && before && startAt[i] !== null && startAt[i]! < from && !((before.get('repeatcount') as number) > 0)) {
      before.set('repeatcount', count);
    }
    // The start of a repeat that ends after them moves to the bar after them.
    if (m.get('isrepeatstart') && after) {
      let end = i;
      while (end < mbs.length && !((mbs[end].get('repeatcount') as number) > 0)) end++;
      if (end > to && end < mbs.length) after.set('isrepeatstart', true);
    }
    if (m.has('section') && after && !after.has('section')) after.set('section', m.get('section'));
  }
  // The tempo the deleted bars ended with goes on after them.
  const tempo = mbs
    .slice(from, to + 1)
    .flatMap((m) => list(m, 'tempoautomations'))
    .pop();
  if (tempo && after && list(after, 'tempoautomations').length === 0) {
    const t = structuredClone(tempo);
    t.set('ratioposition', 0);
    after.set('tempoautomations', [t]);
  }
  mbs.splice(from, to - from + 1);
  for (const staves of stavesOf(o)) for (const st of staves) barsOf(st).splice(from, to - from + 1);
  const map = identity(score.masterBars.length);
  map.splice(from, to - from + 1);
  return { score: fromJs(o), from: map, changed: [], select: Math.min(from, mbs.length - 1) };
}
