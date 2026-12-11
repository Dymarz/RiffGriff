// Metronome for sheet music (PDFs, photos): settings, time signatures, accents, tap tempo and the
// click schedule of one bar. Pure logic, no Web Audio, so it is unit-testable. The audio part is in click.ts.

export const BPM_MIN = 30;
export const BPM_MAX = 250;

/** Time signatures offered directly; others can be entered as "n/4" or "n/8". */
export const METER_PRESETS = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8'] as const;
export const NUMERATOR_MAX = 16;

/** Per beat of the bar: 0 silent, 1 soft, 2 normal, 3 accented. */
export type AccentLevel = 0 | 1 | 2 | 3;
/** Extra soft clicks per quarter note (x/4 only): none, eighths, triplets, sixteenths. */
export type Subdivision = 1 | 2 | 3 | 4;
export const SUBDIVISIONS: readonly Subdivision[] = [1, 2, 3, 4];
/** Old per-piece sound choice, still read and kept in library.json; the sound now is the device's click kit (clickkit.ts). */
export const CLICK_SOUNDS = ['click', 'wood', 'cowbell', 'rim', 'beep'] as const;
export type ClickSound = (typeof CLICK_SOUNDS)[number];

export interface MetronomeSettings {
  /** Quarter notes per minute, also in x/8 time. */
  bpm: number;
  /** Time signature, e.g. "4/4" or "7/8". */
  meter: string;
  /** x/8 and 5/4: how the beats are grouped, e.g. [2, 2, 3]. */
  grouping: number[];
  /** One level per beat of the bar. */
  accents: AccentLevel[];
  /** x/8: click only the first eighth of each group. */
  mainOnly: boolean;
  subdivision: Subdivision;
  sound: ClickSound;
  /** 0–100. */
  volume: number;
}

export interface Meter {
  n: number;
  d: 4 | 8;
}

export function clampBpm(v: number): number {
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(v)));
}

export function parseMeter(s: unknown): Meter | null {
  const m = typeof s === 'string' ? /^(\d{1,2})\/(4|8)$/.exec(s) : null;
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= NUMERATOR_MAX ? { n, d: Number(m[2]) as 4 | 8 } : null;
}

/** Ways to group the beats of a bar. The first is the default. */
export function groupingsFor({ n, d }: Meter): number[][] {
  if (d === 4) return n === 5 ? [[3, 2], [2, 3]] : [Array(n).fill(1)];
  const fixed: Record<number, number[][]> = {
    5: [[3, 2], [2, 3]],
    7: [[2, 2, 3], [3, 2, 2], [2, 3, 2]],
    8: [[3, 3, 2], [2, 2, 2, 2]],
  };
  if (fixed[n]) return fixed[n];
  // Threes, with twos at the end where the bar doesn't divide by three (10/8 = 3+3+2+2).
  const out: number[] = [];
  let rest = n;
  while (rest > 0) {
    const take = rest === 4 ? 2 : rest >= 3 ? 3 : rest;
    out.push(take);
    rest -= take;
  }
  return [out];
}

/** Index of the first beat of each group. */
export function groupStarts(grouping: number[]): number[] {
  const out: number[] = [];
  let i = 0;
  for (const g of grouping) {
    out.push(i);
    i += g;
  }
  return out;
}

/** First beat accented; in x/8 (and 5/4) the start of every further group normal and the rest soft. */
export function defaultAccents(meter: Meter, grouping: number[]): AccentLevel[] {
  if (meter.n === 1) return [2];
  const starts = groupStarts(grouping);
  return Array.from({ length: meter.n }, (_, i): AccentLevel => {
    if (i === 0) return 3;
    if (meter.d === 8) return starts.includes(i) ? 2 : 1;
    return 2;
  });
}

export const DEFAULT_METRONOME: MetronomeSettings = {
  bpm: 80,
  meter: '4/4',
  grouping: [1, 1, 1, 1],
  accents: [3, 2, 2, 2],
  mainOnly: false,
  subdivision: 1,
  sound: 'click',
  volume: 80,
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Reads stored settings, also the old form `{ bpm, beats }` (beats per bar in quarter notes, 1 = no accent).
 * Anything that doesn't fit the time signature falls back to its defaults.
 */
export function normalizeMetronome(v: unknown): MetronomeSettings {
  const o = (v ?? {}) as Partial<MetronomeSettings> & { beats?: unknown };
  const bpm = typeof o.bpm === 'number' && Number.isFinite(o.bpm) ? clampBpm(o.bpm) : DEFAULT_METRONOME.bpm;
  const legacy = typeof o.beats === 'number' && Number.isInteger(o.beats) ? `${o.beats}/4` : undefined;
  const meter = parseMeter(o.meter) ?? parseMeter(legacy) ?? parseMeter(DEFAULT_METRONOME.meter)!;
  const choices = groupingsFor(meter);
  const grouping =
    Array.isArray(o.grouping) && choices.some((g) => g.join('+') === o.grouping!.join('+')) ? [...o.grouping] : choices[0];
  const accents =
    Array.isArray(o.accents) && o.accents.length === meter.n && o.accents.every((a) => [0, 1, 2, 3].includes(a as number))
      ? ([...o.accents] as AccentLevel[])
      : defaultAccents(meter, grouping);
  return {
    bpm,
    meter: `${meter.n}/${meter.d}`,
    grouping: sum(grouping) === meter.n ? grouping : choices[0],
    accents,
    mainOnly: o.mainOnly === true,
    subdivision: SUBDIVISIONS.includes(o.subdivision as Subdivision) ? (o.subdivision as Subdivision) : 1,
    sound: (CLICK_SOUNDS as readonly unknown[]).includes(o.sound) ? (o.sound as ClickSound) : DEFAULT_METRONOME.sound,
    volume: typeof o.volume === 'number' && Number.isFinite(o.volume) ? Math.min(100, Math.max(0, Math.round(o.volume))) : DEFAULT_METRONOME.volume,
  };
}

/** New time signature: its default grouping and accents; tempo, sound and volume stay. */
export function withMeter(s: MetronomeSettings, meterText: string): MetronomeSettings {
  const meter = parseMeter(meterText);
  if (!meter) return s;
  const grouping = groupingsFor(meter)[0];
  return { ...s, meter: `${meter.n}/${meter.d}`, grouping, accents: defaultAccents(meter, grouping) };
}

/** Another grouping of the same bar: accents follow the new group starts. */
export function withGrouping(s: MetronomeSettings, grouping: number[]): MetronomeSettings {
  const meter = parseMeter(s.meter)!;
  return { ...s, grouping, accents: defaultAccents(meter, grouping) };
}

/** Tapping a beat cycles it: accented → normal → soft → silent → accented. */
export function cycleAccent(level: AccentLevel): AccentLevel {
  return level === 0 ? 3 : ((level - 1) as AccentLevel);
}

/** One click: when within the bar (seconds), which beat it belongs to, and how loud. 'sub' = soft subdivision click. */
export interface Click {
  at: number;
  beat: number;
  level: AccentLevel | 'sub';
}

/**
 * The clicks of one bar and the bar's length in seconds. Silent beats are kept with level 0, so changing
 * accents never shifts the click positions (the running metronome keeps its place in the bar).
 */
export function barClicks(s: MetronomeSettings): { clicks: Click[]; seconds: number } {
  const meter = parseMeter(s.meter) ?? { n: 4, d: 4 };
  const quarter = 60 / clampBpm(s.bpm);
  const clicks: Click[] = [];
  if (meter.d === 8) {
    const eighth = quarter / 2;
    const starts = groupStarts(s.grouping);
    for (let b = 0; b < meter.n; b++) {
      const level = s.mainOnly && !starts.includes(b) ? 0 : s.accents[b] ?? 2;
      clicks.push({ at: b * eighth, beat: b, level });
    }
    return { clicks, seconds: meter.n * eighth };
  }
  const sub = s.subdivision;
  for (let b = 0; b < meter.n; b++) {
    clicks.push({ at: b * quarter, beat: b, level: s.accents[b] ?? 2 });
    for (let k = 1; k < sub; k++) clicks.push({ at: b * quarter + (k * quarter) / sub, beat: b, level: 'sub' });
  }
  return { clicks, seconds: meter.n * quarter };
}

/** Settings that change where the clicks of a bar fall (a running metronome starts a new bar then). */
export function clickLayout(s: MetronomeSettings): string {
  return `${s.meter}|${parseMeter(s.meter)?.d === 4 ? s.subdivision : 1}`;
}

/** Taps further apart than this start a new measurement. */
export const TAP_RESET_MS = 2000;

/**
 * Tempo from tap times (ms, oldest first): the mean of the last up to 4 intervals.
 * Returns null until two taps belong together.
 */
export function tapTempo(taps: number[]): number | null {
  const recent = currentTaps(taps).slice(-5);
  if (recent.length < 2) return null;
  const mean = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
  return clampBpm(60000 / mean);
}

/** The taps since the last pause longer than TAP_RESET_MS. */
export function currentTaps(taps: number[]): number[] {
  let start = 0;
  for (let i = 1; i < taps.length; i++) if (taps[i] - taps[i - 1] > TAP_RESET_MS) start = i;
  return taps.slice(start);
}

export function beatSeconds(bpm: number): number {
  return 60 / clampBpm(bpm);
}

/** Beat `n` (counted from 0 since start) is the first of its bar. Used for the clicks during a loop rest. */
export function isAccent(n: number, beats: number): boolean {
  return beats > 1 && n % beats === 0;
}
