// Sound settings per guitar, per device: new (GeneralUser) or old (Sonivox) samples, and for the new ones
// volume, brightness and release. The packs (guitarpacks.ts) carry attenuation, filter cutoff and release
// generators in every preset zone; preset generators add to the instrument's, so a setting is an offset
// added to those values in the pack's bytes before it is loaded. Pure logic.
import { PACK_PROGRAMS } from './guitarpacks';

export interface GuitarTone {
  samples: 'new' | 'old';
  /** dB, VOLUME_RANGE. */
  volume: number;
  /** Steps of BRIGHTNESS_STEP cents of low-pass cutoff; 0 = open (as shipped), negative = darker. */
  brightness: number;
  /** Steps of RELEASE_STEP timecents; 0 = as shipped, negative = shorter, positive = longer. */
  release: number;
}

export type GuitarTones = Record<number, GuitarTone>;

export const VOLUME_RANGE = [-12, 12] as const;
export const BRIGHTNESS_RANGE = [-10, 0] as const;
export const RELEASE_RANGE = [-6, 6] as const;
const BRIGHTNESS_STEP = 400; // cents: 10 steps take the cutoff from ~20 kHz to ~2 kHz
const RELEASE_STEP = 400; // timecents: a factor of ~1.26 per step, ×¼ … ×4

export const DEFAULT_TONE: GuitarTone = { samples: 'new', volume: 0, brightness: 0, release: 0 };

const clampInt = (v: unknown, [lo, hi]: readonly [number, number]) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : 0;

export function normalizeTone(v: unknown): GuitarTone {
  const o = (v ?? {}) as Partial<GuitarTone>;
  return {
    samples: o.samples === 'old' ? 'old' : 'new',
    volume: clampInt(o.volume, VOLUME_RANGE),
    brightness: clampInt(o.brightness, BRIGHTNESS_RANGE),
    release: clampInt(o.release, RELEASE_RANGE),
  };
}

/** Every guitar program with its settings; unknown keys are dropped, missing ones get the default. */
export function normalizeTones(v: unknown): GuitarTones {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(PACK_PROGRAMS.map((p) => [p, normalizeTone(o[p])]));
}

export function isDefaultTone(t: GuitarTone): boolean {
  return t.samples === 'new' && !t.volume && !t.brightness && !t.release;
}

const STORAGE_KEY = 'riffgriff.guitarTone';

/** Settings of this device (a sound preference like the metronome's, not part of the library). */
export function loadTones(): GuitarTones {
  try {
    return normalizeTones(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return normalizeTones(null);
  }
}

export function saveTones(t: GuitarTones) {
  try {
    // Only what differs from the default.
    const changed = Object.fromEntries(Object.entries(t).filter(([, v]) => !isDefaultTone(v)));
    if (Object.keys(changed).length) localStorage.setItem(STORAGE_KEY, JSON.stringify(changed));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage full or blocked: the setting lasts for this visit
  }
}

const GEN_FILTER_FC = 8;
const GEN_RELEASE = 38;
const GEN_ATTENUATION = 48;

/** A copy of a pack with `tone` applied (the pack's own values stay the base). */
export function tunePack(pack: Uint8Array, tone: GuitarTone): Uint8Array {
  const out = pack.slice();
  if (isDefaultTone(tone)) return out;
  const gen = findChunk(out, 'pgen');
  if (!gen) return out;
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  const add: Record<number, number> = {
    [GEN_FILTER_FC]: tone.brightness * BRIGHTNESS_STEP,
    [GEN_RELEASE]: tone.release * RELEASE_STEP,
    [GEN_ATTENUATION]: -tone.volume * 10, // centibels
  };
  for (let o = gen.start; o + 4 <= gen.end; o += 4) {
    const op = view.getUint16(o, true);
    if (add[op]) view.setInt16(o + 2, Math.max(-32768, Math.min(32767, view.getInt16(o + 2, true) + add[op])), true);
  }
  return out;
}

/** Byte range of a chunk inside the RIFF lists of a SoundFont. */
export function findChunk(data: Uint8Array, id: string): { start: number; end: number } | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const tag = (o: number) => String.fromCharCode(data[o], data[o + 1], data[o + 2], data[o + 3]);
  const walk = (from: number, to: number): { start: number; end: number } | null => {
    for (let o = from; o + 8 <= to; ) {
      const size = view.getUint32(o + 4, true);
      if (tag(o) === id) return { start: o + 8, end: o + 8 + size };
      if (tag(o) === 'LIST') {
        const found = walk(o + 12, o + 8 + size);
        if (found) return found;
      }
      o += 8 + size + (size & 1);
    }
    return null;
  };
  return walk(12, data.length);
}
