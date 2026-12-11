// The metronome's sounds: drums from GeneralUser GS's standard kit (public/sounds/, built by
// scripts/soundfont/click_pack.py + click_wavs.mjs). One choice per device for both metronomes: the tab
// player plays them as MIDI notes from the appended clicks SoundFont (tabclick.ts), the sheet music
// metronome as WAV files with Web Audio (click.ts). A kit says which drum, how hard, sounds on each accent
// level (3 = accented … 1 = soft, sub = subdivision). The own metronome ('custom') instead has a pattern
// per time signature: a drum and stroke for every beat. Pure logic plus the per-device choice.
import { signal } from '@preact/signals';
import { type Meter, defaultAccents, groupingsFor } from './metronome';

/** GM drum key per sound; the same list as scripts/soundfont/click_palette.json. */
export const DRUMS = {
  kick: 36, snare: 38, sidestick: 37, clap: 39, hihat: 42, pedalhat: 44, sticks: 31, claves: 75,
  woodhi: 76, woodlo: 77, click: 33, bell: 34, cowbell: 56, tambourine: 54, shaker: 70,
} as const;
export type Drum = keyof typeof DRUMS;

/** Bank of the clicks SoundFont's preset (program 0): no song uses it, so it never replaces a song's sounds. */
export const CLICK_BANK = 99;
/** Raise when the sounds change, so browsers fetch them anew instead of the cached ones. */
export const CLICK_SOUNDS_VERSION = 1;
export const CLICKS_PATH = `sounds/clicks.sf2?v=${CLICK_SOUNDS_VERSION}`;
export const drumWavPath = (d: Drum) => `sounds/clicks/${d}.wav?v=${CLICK_SOUNDS_VERSION}`;

export type HitLevel = 3 | 2 | 1 | 'sub';
export interface Hit {
  drum: Drum;
  /** MIDI velocity 1–127. */
  velocity: number;
}
export type Kit = Record<HitLevel, Hit>;

export const PRESET_IDS = ['hihat', 'woodblock', 'claves', 'sidestick', 'metronome'] as const;
export type PresetId = (typeof PRESET_IDS)[number];
/** The presets and the own metronome. */
export const KIT_IDS = [...PRESET_IDS, 'custom'] as const;
export type KitId = (typeof KIT_IDS)[number];
export const DEFAULT_KIT: KitId = 'hihat';

const VELOCITY: Record<HitLevel, number> = { 3: 127, 2: 100, 1: 80, sub: 64 };
/** A kit of one drum, softer on the lower levels; `accent`: another drum on level 3. */
function kit(drum: Drum, accent: Drum = drum, rest: Drum = drum): Kit {
  return {
    3: { drum: accent, velocity: VELOCITY[3] },
    2: { drum: rest, velocity: VELOCITY[2] },
    1: { drum: rest, velocity: VELOCITY[1] },
    sub: { drum: rest, velocity: VELOCITY.sub },
  };
}

export const KITS: Record<PresetId, Kit> = {
  hihat: kit('hihat'),
  woodblock: kit('woodlo', 'woodhi'),
  claves: kit('claves'),
  sidestick: kit('sidestick'),
  metronome: kit('click', 'bell'),
};

export function normalizeKit(v: unknown): KitId {
  return (KIT_IDS as readonly unknown[]).includes(v) ? (v as KitId) : DEFAULT_KIT;
}

/** Where a click falls: its beat in a bar of `meter`, and the beat's accent level (for presets). */
export interface BeatPlace {
  beat: number;
  meter: Meter;
  level: HitLevel;
}

/** The drum and stroke of a click: by accent level for a preset, by beat from the pattern for the own metronome. */
export function hitFor(place: BeatPlace, kitId: KitId, custom: CustomKit = customKit.peek()): Hit {
  if (kitId !== 'custom') return KITS[kitId][place.level];
  const pattern = patternFor(custom, place.meter);
  const hit = pattern[place.beat] ?? pattern[pattern.length - 1];
  return place.level === 'sub' ? { drum: hit.drum, velocity: VELOCITY.sub } : hit;
}

/** Drums a kit uses (to load only those). */
export function kitDrums(kitId: KitId, custom: CustomKit = customKit.peek()): Drum[] {
  const hits = kitId === 'custom' ? [...Object.values(custom.patterns).flat(), ...baseOf(custom)] : Object.values(KITS[kitId]);
  return [...new Set(hits.map((h) => h.drum))];
}

// ------------------------------------------------------------------ own metronome

/** Patterns by time signature ("3/4", "7/8"), and the one edited last (the base for other time signatures). */
export interface CustomKit {
  patterns: Record<string, Hit[]>;
  last?: string;
}

/** Time signatures offered in the designer. */
export const DESIGN_METERS = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8'] as const;
const DEFAULT_BASE: Hit[] = [
  { drum: 'kick', velocity: 127 },
  { drum: 'sticks', velocity: VELOCITY[2] },
];

export const meterKey = (m: Meter) => `${m.n}/${m.d}`;

/** The first two beats of the pattern edited last: one for the one, one for the other beats. */
function baseOf(c: CustomKit): Hit[] {
  const p = (c.last && c.patterns[c.last]) || DEFAULT_BASE;
  return [p[0], p[1] ?? p[0]];
}

/**
 * The pattern for a time signature: the saved one, else one made from the base (the one on beat 1, the
 * other beats with the second beat's drum, softer where the time signature's accents are soft).
 */
export function patternFor(c: CustomKit, meter: Meter): Hit[] {
  const saved = c.patterns[meterKey(meter)];
  if (saved && saved.length === meter.n) return saved;
  const [one, rest] = baseOf(c);
  const levels = defaultAccents(meter, groupingsFor(meter)[0]);
  return levels.map((level, i) =>
    i === 0 && meter.n > 1 ? one : { drum: rest.drum, velocity: level === 1 ? Math.round(rest.velocity * 0.8) : rest.velocity },
  );
}

/** A pattern with beat `beat` changed, stored and marked as the last edited. */
export function withBeat(c: CustomKit, meter: Meter, beat: number, hit: Hit): CustomKit {
  const pattern = patternFor(c, meter).slice();
  pattern[beat] = hit;
  return { patterns: { ...c.patterns, [meterKey(meter)]: pattern }, last: meterKey(meter) };
}

/** Removes a time signature's pattern (it follows the base again). */
export function withoutMeter(c: CustomKit, meter: Meter): CustomKit {
  const patterns = { ...c.patterns };
  delete patterns[meterKey(meter)];
  const last = c.last === meterKey(meter) ? Object.keys(patterns)[0] : c.last;
  return last ? { patterns, last } : { patterns };
}

const clampVelocity = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(127, Math.max(1, Math.round(v))) : VELOCITY[2]);

export function normalizeCustom(v: unknown): CustomKit {
  const o = (v && typeof v === 'object' ? v : {}) as { patterns?: unknown; last?: unknown };
  const patterns: Record<string, Hit[]> = {};
  if (o.patterns && typeof o.patterns === 'object')
    for (const [k, list] of Object.entries(o.patterns as Record<string, unknown>)) {
      const m = /^(\d{1,2})\/(4|8)$/.exec(k);
      if (!m || !Array.isArray(list) || list.length !== Number(m[1])) continue;
      const hits = list.map((h) => (h && typeof h === 'object' ? (h as { drum?: unknown; velocity?: unknown }) : {}));
      if (!hits.every((h) => typeof h.drum === 'string' && h.drum in DRUMS)) continue;
      patterns[k] = hits.map((h) => ({ drum: h.drum as Drum, velocity: clampVelocity(h.velocity) }));
    }
  const last = typeof o.last === 'string' && patterns[o.last] ? o.last : undefined;
  return last ? { patterns, last } : { patterns };
}

const STORAGE_KEY = 'riffgriff.clickKit';
const CUSTOM_KEY = 'riffgriff.clickCustom';

function readStored(): KitId {
  try {
    return normalizeKit(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_KIT;
  }
}

function readCustom(): CustomKit {
  try {
    return normalizeCustom(JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '{}'));
  } catch {
    return { patterns: {} };
  }
}

const hasStorage = typeof localStorage !== 'undefined';
/** The metronome sound of this device (both metronomes). */
export const clickKit = signal<KitId>(hasStorage ? readStored() : DEFAULT_KIT);
/** The own metronome's patterns on this device. */
export const customKit = signal<CustomKit>(hasStorage ? readCustom() : { patterns: {} });

export function setCustomKit(c: CustomKit) {
  customKit.value = c;
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(c));
  } catch {
    // storage full or blocked: the pattern lasts for this visit
  }
}

export function setClickKit(id: KitId) {
  clickKit.value = id;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // storage full or blocked: the choice lasts for this visit
  }
}
