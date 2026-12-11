// The metronome that clicks along with tab playback: its accents and volume, and the note for each beat
// (the sound is the device's click kit, clickkit.ts). alphaTab's own metronome has one fixed sound without
// accents, so we write the clicks into the MIDI as notes on a channel of their own instead, played by the
// clicks SoundFont's preset (bank CLICK_BANK; drum notes outside channel 9 would find no samples in a
// drum kit). Pure logic; player.ts adds the notes.
import { CLICK_BANK, DRUMS, type HitLevel, type KitId, beatHits } from './clickkit';
import { defaultAccents, groupingsFor } from './metronome';

/** none: all beats alike; bar: first beat of the bar; beats: also the main beats (e.g. 1 and 4 in 6/8). */
export const TAB_ACCENTS = ['none', 'bar', 'beats'] as const;
export type TabAccent = (typeof TAB_ACCENTS)[number];

export interface TabClickSettings {
  accent: TabAccent;
  /** 0–100. */
  volume: number;
}

export const DEFAULT_TAB_CLICK: TabClickSettings = { accent: 'bar', volume: 80 };

export function normalizeTabClick(v: unknown): TabClickSettings {
  const o = (v ?? {}) as Partial<TabClickSettings>;
  return {
    accent: (TAB_ACCENTS as readonly unknown[]).includes(o.accent) ? (o.accent as TabAccent) : DEFAULT_TAB_CLICK.accent,
    volume: typeof o.volume === 'number' && Number.isFinite(o.volume) ? Math.min(100, Math.max(0, Math.round(o.volume))) : DEFAULT_TAB_CLICK.volume,
  };
}

const STORAGE_KEY = 'riffgriff.tabClick';

/** Settings of this device (like the theme: a sound preference, not part of the library). */
export function loadTabClick(): TabClickSettings {
  try {
    return normalizeTabClick(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return { ...DEFAULT_TAB_CLICK };
  }
}

export function saveTabClick(s: TabClickSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // storage full or blocked: the setting lasts for this visit
  }
}

const FALLBACK = { program: 115, key: 84 }; // Sonivox woodblock; an accent a fifth higher

/** Bank and program for the click channel: the clicks SoundFont, or Sonivox's woodblock until it loaded. */
export function clickProgram(packLoaded: boolean): { bank: number; program: number } {
  return packLoaded ? { bank: CLICK_BANK, program: 0 } : { bank: 0, program: FALLBACK.program };
}

/**
 * The notes for beat `beat` (0-based) of a bar with `beats` beats of `denominator` (4 = quarters,
 * 8 = eighths), as alphaTab's metronome counts them; `at` 0…1 of the beat (own metronomes play steps
 * between the beats, and several drums at once).
 */
export function clickNotes(
  beat: number,
  beats: number,
  denominator: number,
  s: TabClickSettings,
  kit: KitId,
  packLoaded = true,
): { key: number; velocity: number; at: number }[] {
  const meter = { n: beats, d: (denominator === 8 ? 8 : 4) as 4 | 8 };
  let level: 1 | 2 | 3 = 2;
  if (s.accent === 'bar') level = beat === 0 && beats > 1 ? 3 : 2;
  else if (s.accent === 'beats' && beats > 1) {
    level = defaultAccents(meter, groupingsFor(meter)[0])[beat] as 1 | 2 | 3;
    if (meter.d === 4 && beat > 0) level = 2;
  }
  // An own metronome's grid has its accents built in.
  const hits = beatHits({ beat, meter, level: level as HitLevel }, kit);
  if (!packLoaded) return hits.map((h) => ({ key: FALLBACK.key + (h.velocity > 110 ? 7 : 0), velocity: h.velocity, at: h.at }));
  return hits.map((h) => ({ key: DRUMS[h.drum], velocity: h.velocity, at: h.at }));
}

/**
 * Beats per bar for each metronome event, from its counter (0, 1, 2, … restarting with every bar).
 * A bar's beat count is the highest counter in it plus one.
 */
export function beatsPerBar(counters: number[]): number[] {
  const out: number[] = new Array(counters.length);
  let start = 0;
  for (let i = 1; i <= counters.length; i++) {
    if (i === counters.length || counters[i] <= counters[i - 1]) {
      const n = counters[i - 1] + 1;
      for (let j = start; j < i; j++) out[j] = n;
      start = i;
    }
  }
  return out;
}

/** alphaTab's metronome event length in ticks → note value (960 ticks = a quarter). */
export function denominatorOf(durationTicks: number): number {
  return Math.round(3840 / durationTicks);
}

/** A free MIDI channel for the clicks: after the highest one the score uses, never the drum channel 9. */
export function clickChannel(used: Iterable<number>): number {
  let c = Math.max(-1, ...used) + 1;
  if (c === 9) c = 10;
  return c;
}
