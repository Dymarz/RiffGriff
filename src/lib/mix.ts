// Loop rest and track mix: pure logic, no alphaTab dependency, so it is unit-testable.

/** Bars of silence between two loop repetitions. */
export const LOOP_GAPS = [0, 1, 2, 4] as const;
export type LoopGap = (typeof LOOP_GAPS)[number];

export function normalizeLoopGap(v: unknown): LoopGap {
  return (LOOP_GAPS as readonly unknown[]).includes(v) ? (v as LoopGap) : 0;
}

/** MIDI ticks per quarter note in alphaTab. */
export const TICKS_PER_QUARTER = 960;

/**
 * Length of the rest in milliseconds: `bars` bars of `barTicks` each, at `bpm` (quarter notes)
 * played at `tempoPercent` of the original speed.
 */
export function restMs(bars: number, barTicks: number, bpm: number, tempoPercent: number): number {
  if (bars <= 0 || barTicks <= 0 || bpm <= 0 || tempoPercent <= 0) return 0;
  const quarters = (bars * barTicks) / TICKS_PER_QUARTER;
  return Math.round((quarters * 60000) / (bpm * (tempoPercent / 100)));
}

/** Tempo in effect at `bar`: the last tempo change at or before it, else the song tempo. */
export function tempoAtBar(songBpm: number, changes: { bar: number; bpm: number }[], bar: number): number {
  let bpm = songBpm;
  for (const c of changes) if (c.bar <= bar && c.bpm > 0) bpm = c.bpm;
  return bpm;
}

/** Mute and solo per track, stored per song in library.json (`mix`). Track indices of the score. */
export interface TrackMix {
  mute: number[];
  solo: number[];
}

export function normalizeMix(v: unknown, trackCount: number): TrackMix {
  const list = (x: unknown) =>
    Array.isArray(x)
      ? [...new Set(x.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < trackCount))].sort((a, b) => a - b)
      : [];
  const o = (v ?? {}) as Partial<TrackMix>;
  return { mute: list(o.mute), solo: list(o.solo) };
}

export function toggleIn(list: number[], i: number): number[] {
  return list.includes(i) ? list.filter((x) => x !== i) : [...list, i].sort((a, b) => a - b);
}

/** Whether a track is heard: with any solo, only soloed tracks play; muted tracks never do. */
export function audible(mix: TrackMix, i: number): boolean {
  if (mix.mute.includes(i)) return false;
  return mix.solo.length === 0 || mix.solo.includes(i);
}

export function isEmptyMix(mix: TrackMix): boolean {
  return mix.mute.length === 0 && mix.solo.length === 0;
}

/**
 * Semitones to shift the sound by to play with the capo on `playCapo` instead of the written `capo`
 * (0 = written without capo).
 */
export function capoShift(capo: number, playCapo: number | null): number {
  return playCapo === null ? 0 : Math.max(0, Math.min(24, Math.round(playCapo))) - Math.max(0, capo);
}

/** Highest fret offered in the capo choice. */
export const CAPO_MAX = 12;

/** Guitar sounds to choose from for playback; 'tab' keeps the instrument of the file. */
export const GUITAR_SOUNDS = ['tab', 'steel', 'nylon', 'clean', 'crunch', 'distorted'] as const;
export type GuitarSound = (typeof GUITAR_SOUNDS)[number];
const GUITAR_PROGRAMS: Record<Exclude<GuitarSound, 'tab'>, number> = { nylon: 24, steel: 25, clean: 27, crunch: 29, distorted: 30 };

export function normalizeGuitarSound(v: unknown): GuitarSound {
  return (GUITAR_SOUNDS as readonly unknown[]).includes(v) ? (v as GuitarSound) : 'tab';
}

/** General MIDI guitars (programs 24–31, 0-based). */
export function isGuitarProgram(program: number): boolean {
  return program >= 24 && program <= 31;
}

/** MIDI program to play a guitar track with, given its program in the file. Other instruments stay. */
export function guitarProgram(original: number, sound: GuitarSound): number {
  return sound === 'tab' || !isGuitarProgram(original) ? original : GUITAR_PROGRAMS[sound];
}
