// The metronome that clicks along with tab playback: its sound, accents and volume, and the note for
// each beat. alphaTab's own metronome has one fixed sound without accents, so we write the clicks into
// the MIDI as notes on a channel of their own instead (melodic percussion programs: alphaTab loads only
// the samples a file uses, and drum notes outside channel 9 would find none). Pure logic; player.ts
// adds the notes.
import { type ClickSound, defaultAccents, groupingsFor } from './metronome';

export const TAB_CLICK_SOUNDS = ['click', 'wood', 'agogo', 'marimba', 'beep'] as const;
export type TabClickSound = (typeof TAB_CLICK_SOUNDS)[number];
/** none: all beats alike; bar: first beat of the bar; beats: also the main beats (e.g. 1 and 4 in 6/8). */
export const TAB_ACCENTS = ['none', 'bar', 'beats'] as const;
export type TabAccent = (typeof TAB_ACCENTS)[number];

export interface TabClickSettings {
  sound: TabClickSound;
  accent: TabAccent;
  /** 0–100. */
  volume: number;
}

export const DEFAULT_TAB_CLICK: TabClickSettings = { sound: 'click', accent: 'bar', volume: 80 };

export function normalizeTabClick(v: unknown): TabClickSettings {
  const o = (v ?? {}) as Partial<TabClickSettings>;
  return {
    sound: (TAB_CLICK_SOUNDS as readonly unknown[]).includes(o.sound) ? (o.sound as TabClickSound) : DEFAULT_TAB_CLICK.sound,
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

/** The closest Web Audio sound (click.ts) for the clicks during a loop rest, when no MIDI plays. */
export function restClickSound(s: TabClickSound): ClickSound {
  return ({ click: 'click', wood: 'wood', agogo: 'cowbell', marimba: 'wood', beep: 'beep' } as const)[s];
}

/** General MIDI program and key for each sound; an accented beat sounds a fifth higher. */
export const CLICK_PROGRAMS: Record<TabClickSound, { program: number; key: number }> = {
  click: { program: 115, key: 84 }, // high wood block, very short
  wood: { program: 115, key: 72 },
  agogo: { program: 113, key: 72 },
  marimba: { program: 12, key: 84 },
  beep: { program: 80, key: 84 }, // square lead
};
const VELOCITY = { 3: 127, 2: 80, 1: 56 } as const;

/**
 * The note for beat `beat` (0-based) of a bar with `beats` beats of `denominator` (4 = quarters,
 * 8 = eighths), as alphaTab's metronome counts them.
 */
export function clickNote(beat: number, beats: number, denominator: number, s: TabClickSettings): { key: number; velocity: number } {
  let level: 1 | 2 | 3 = 2;
  if (s.accent === 'bar') level = beat === 0 && beats > 1 ? 3 : 2;
  else if (s.accent === 'beats' && beats > 1) {
    const meter = { n: beats, d: (denominator === 8 ? 8 : 4) as 4 | 8 };
    level = defaultAccents(meter, groupingsFor(meter)[0])[beat] as 1 | 2 | 3;
    if (meter.d === 4 && beat > 0) level = 2;
  }
  return { key: CLICK_PROGRAMS[s.sound].key + (level === 3 ? 7 : 0), velocity: VELOCITY[level] };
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
