// Metronome for sheet music (PDFs, photos): settings, tap tempo and the click schedule.
// Pure logic, no Web Audio, so it is unit-testable. The audio part is in click.ts.

export const BPM_MIN = 30;
export const BPM_MAX = 250;
/** Beats per bar; 1 means no accent. */
export const BEAT_CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 12] as const;

export interface MetronomeSettings {
  bpm: number;
  beats: number;
}

export const DEFAULT_METRONOME: MetronomeSettings = { bpm: 80, beats: 4 };

export function clampBpm(v: number): number {
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(v)));
}

export function normalizeMetronome(v: unknown): MetronomeSettings {
  const o = (v ?? {}) as Partial<MetronomeSettings>;
  const bpm = typeof o.bpm === 'number' && Number.isFinite(o.bpm) ? clampBpm(o.bpm) : DEFAULT_METRONOME.bpm;
  const beats = (BEAT_CHOICES as readonly number[]).includes(o.beats as number) ? (o.beats as number) : DEFAULT_METRONOME.beats;
  return { bpm, beats };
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

/** Beat `n` (counted from 0 since start) is the first of its bar. */
export function isAccent(n: number, beats: number): boolean {
  return beats > 1 && n % beats === 0;
}
