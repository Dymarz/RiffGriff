// The metronome's sounds: drums from GeneralUser GS's standard kit (public/sounds/, built by
// scripts/soundfont/click_pack.py + click_wavs.mjs). One choice per device for both metronomes: the tab
// player plays them as MIDI notes from the appended clicks SoundFont (tabclick.ts), the sheet music
// metronome as WAV files with Web Audio (click.ts). A kit says which drum, how hard, sounds on each accent
// level (3 = accented … 1 = soft, sub = subdivision). Pure logic plus the per-device choice.
import { signal } from '@preact/signals';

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

export const KIT_IDS = ['hihat', 'woodblock', 'claves', 'sidestick', 'metronome'] as const;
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

export const KITS: Record<KitId, Kit> = {
  hihat: kit('hihat'),
  woodblock: kit('woodlo', 'woodhi'),
  claves: kit('claves'),
  sidestick: kit('sidestick'),
  metronome: kit('click', 'bell'),
};

export function normalizeKit(v: unknown): KitId {
  return (KIT_IDS as readonly unknown[]).includes(v) ? (v as KitId) : DEFAULT_KIT;
}

/** The drum and stroke for an accent level of a kit. */
export function hitFor(level: HitLevel, kitId: KitId): Hit {
  return KITS[kitId][level];
}

/** Drums a kit uses (to load only those). */
export function kitDrums(kitId: KitId): Drum[] {
  return [...new Set(Object.values(KITS[kitId]).map((h) => h.drum))];
}

const STORAGE_KEY = 'riffgriff.clickKit';

function readStored(): KitId {
  try {
    return normalizeKit(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_KIT;
  }
}

/** The metronome sound of this device (both metronomes). */
export const clickKit = signal<KitId>(typeof localStorage === 'undefined' ? DEFAULT_KIT : readStored());

export function setClickKit(id: KitId) {
  clickKit.value = id;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // storage full or blocked: the choice lasts for this visit
  }
}
