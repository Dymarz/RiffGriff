// The metronome's sounds: drums from GeneralUser GS's standard kit (public/sounds/, built by
// scripts/soundfont/click_pack.py + click_wavs.mjs). One choice per device for both metronomes: the tab
// player plays them as MIDI notes from the appended clicks SoundFont (tabclick.ts), the sheet music
// metronome as WAV files with Web Audio (click.ts). A kit says which drum, how hard, sounds on each accent
// level (3 = accented … 1 = soft, sub = subdivision). Own metronomes (up to MAX_OWN, named) are drum grids
// instead: per time signature a note value (steps per beat) and which drums sound on which step, several
// at once. Pure logic plus the per-device choice.
import { signal } from '@preact/signals';
import type { Meter } from './metronome';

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
/** A preset, or an own metronome as `own:<id>`. */
export type KitId = PresetId | `own:${string}`;
export const DEFAULT_KIT: PresetId = 'hihat';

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

export const isPreset = (k: unknown): k is PresetId => (PRESET_IDS as readonly unknown[]).includes(k);
export const ownKitId = (id: string): KitId => `own:${id}`;

/** The choice if it still exists, else the default. */
export function normalizeKit(v: unknown, own: OwnKit[] = ownKits.peek()): KitId {
  if (isPreset(v)) return v;
  if (typeof v === 'string' && v.startsWith('own:') && own.some((k) => ownKitId(k.id) === v)) return v as KitId;
  return DEFAULT_KIT;
}

/** Where a click falls: its beat in a bar of `meter`, and the beat's accent level (for presets). */
export interface BeatPlace {
  beat: number;
  meter: Meter;
  level: HitLevel;
}

/** A sound within a beat: `at` 0…1 of the beat's length. */
export interface StepHit extends Hit {
  at: number;
}

/** Strokes of an own metronome: the one loudest, the other beats, the steps between them. */
export const GRID_VELOCITY = { one: 122, beat: 104, between: 76 } as const;

/**
 * The sounds of one beat. A preset plays one drum by accent level; an own metronome plays its grid's
 * steps for that beat (nothing for 'sub': its grid has its own steps between the beats).
 */
export function beatHits(place: BeatPlace, kitId: KitId, own: OwnKit[] = ownKits.peek()): StepHit[] {
  if (isPreset(kitId)) return [{ ...KITS[kitId][place.level], at: 0 }];
  if (place.level === 'sub') return [];
  const k = own.find((o) => ownKitId(o.id) === kitId);
  if (!k) return [{ ...KITS[DEFAULT_KIT][place.level], at: 0 }];
  const grid = gridFor(k, place.meter);
  const out: StepHit[] = [];
  for (let r = 0; r < grid.sub; r++) {
    const step = place.beat * grid.sub + r;
    const velocity = r > 0 ? GRID_VELOCITY.between : place.beat === 0 && place.meter.n > 1 ? GRID_VELOCITY.one : GRID_VELOCITY.beat;
    for (const drum of grid.rows) if (grid.hits[drum]?.includes(step)) out.push({ drum, velocity, at: r / grid.sub });
  }
  return out;
}

/** Drums a kit uses (to load only those). */
export function kitDrums(kitId: KitId, own: OwnKit[] = ownKits.peek()): Drum[] {
  if (isPreset(kitId)) return [...new Set(Object.values(KITS[kitId]).map((h) => h.drum))];
  const k = own.find((o) => ownKitId(o.id) === kitId);
  if (!k) return kitDrums(DEFAULT_KIT);
  const grids = [...Object.values(k.grids), baseGrid(k)];
  return [...new Set(grids.flatMap((g) => g.rows.filter((d) => g.hits[d]?.length)))];
}

// ------------------------------------------------------------------ own metronomes

export const MAX_OWN = 5;
export const NAME_MAX = 24;
export const NOTE_VALUES = [1, 2, 3, 4] as const;
/** Steps per beat: 1 = the beats only, 2 = eighths (in x/4), 3 = triplets, 4 = sixteenths. */
export type NoteValue = (typeof NOTE_VALUES)[number];

/** One time signature of an own metronome: the drums listed (rows) and the steps each sounds on. */
export interface Grid {
  sub: NoteValue;
  rows: Drum[];
  hits: Partial<Record<Drum, number[]>>;
}

export interface OwnKit {
  id: string;
  name: string;
  /** By time signature ("3/4", "7/8"). */
  grids: Record<string, Grid>;
  /** The time signature edited last: the base for time signatures without a grid. */
  last?: string;
}

/** Time signatures offered in the designer. */
export const DESIGN_METERS = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8'] as const;
export const meterKey = (m: Meter) => `${m.n}/${m.d}`;
const meterOf = (key: string): Meter | null => {
  const m = /^(\d{1,2})\/(4|8)$/.exec(key);
  return m ? { n: Number(m[1]), d: Number(m[2]) as 4 | 8 } : null;
};

/** A new metronome: a bass drum on the one, sticks on the other beats (4/4). */
export function newOwnKit(id: string, name: string): OwnKit {
  return { id, name, grids: { '4/4': { sub: 1, rows: ['sticks', 'kick'], hits: { sticks: [1, 2, 3], kick: [0] } } }, last: '4/4' };
}

/** The grid edited last (or any), with its number of beats. */
function baseOf(k: OwnKit): [Grid, number] {
  const key = k.last && k.grids[k.last] ? k.last : Object.keys(k.grids)[0];
  return key ? [k.grids[key], meterOf(key)!.n] : [newOwnKit('', '').grids['4/4'], 4];
}
const baseGrid = (k: OwnKit) => baseOf(k)[0];

/**
 * The grid for a time signature: the saved one, else one made from the base (the grid edited last): its
 * first beat on the one, its second beat on every other beat.
 */
export function gridFor(k: OwnKit, meter: Meter): Grid {
  const saved = k.grids[meterKey(meter)];
  if (saved) return saved;
  const [base, baseBeats] = baseOf(k);
  const hits: Partial<Record<Drum, number[]>> = {};
  for (const d of base.rows) {
    const steps = base.hits[d] ?? [];
    const out: number[] = [];
    for (let b = 0; b < meter.n; b++) {
      const from = b === 0 || baseBeats === 1 ? 0 : 1;
      for (const s of steps) if (Math.floor(s / base.sub) === from) out.push(b * base.sub + (s % base.sub));
    }
    hits[d] = out;
  }
  return { sub: base.sub, rows: [...base.rows], hits };
}

/** `k` with the grid of `meter` replaced (and marked as edited last). */
export function withGrid(k: OwnKit, meter: Meter, grid: Grid): OwnKit {
  return { ...k, grids: { ...k.grids, [meterKey(meter)]: grid }, last: meterKey(meter) };
}

/** A step switched on or off. */
export function toggleStep(g: Grid, drum: Drum, step: number): Grid {
  const has = g.hits[drum]?.includes(step);
  const list = has ? (g.hits[drum] ?? []).filter((s) => s !== step) : [...(g.hits[drum] ?? []), step].sort((a, b) => a - b);
  return { ...g, hits: { ...g.hits, [drum]: list } };
}

/** Another note value: steps on the beats stay; steps between them stay only if the value is the same. */
export function withNoteValue(g: Grid, sub: NoteValue): Grid {
  const hits: Partial<Record<Drum, number[]>> = {};
  for (const d of g.rows) hits[d] = (g.hits[d] ?? []).filter((s) => s % g.sub === 0).map((s) => (s / g.sub) * sub);
  return { sub, rows: g.rows, hits };
}

export function withRow(g: Grid, drum: Drum): Grid {
  return g.rows.includes(drum) ? g : { ...g, rows: [...g.rows, drum], hits: { ...g.hits, [drum]: [] } };
}

export function withoutRow(g: Grid, drum: Drum): Grid {
  const hits = { ...g.hits };
  delete hits[drum];
  return { ...g, rows: g.rows.filter((d) => d !== drum), hits };
}

/** Removes a time signature's grid (it follows the base again). */
export function withoutMeter(k: OwnKit, meter: Meter): OwnKit {
  const grids = { ...k.grids };
  delete grids[meterKey(meter)];
  const last = k.last === meterKey(meter) ? Object.keys(grids)[0] : k.last;
  return { id: k.id, name: k.name, grids, ...(last ? { last } : {}) };
}

function normalizeGrid(v: unknown, meter: Meter): Grid | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as { sub?: unknown; rows?: unknown; hits?: unknown };
  const sub = (NOTE_VALUES as readonly unknown[]).includes(o.sub) ? (o.sub as NoteValue) : null;
  if (!sub || !Array.isArray(o.rows)) return null;
  const rows = [...new Set(o.rows.filter((d): d is Drum => typeof d === 'string' && d in DRUMS))];
  const steps = meter.n * sub;
  const raw = (o.hits && typeof o.hits === 'object' ? o.hits : {}) as Record<string, unknown>;
  const hits: Partial<Record<Drum, number[]>> = {};
  for (const d of rows) {
    const list = Array.isArray(raw[d]) ? (raw[d] as unknown[]) : [];
    hits[d] = [...new Set(list.filter((s): s is number => Number.isInteger(s) && (s as number) >= 0 && (s as number) < steps))].sort((a, b) => a - b);
  }
  return { sub, rows, hits };
}

export function normalizeOwnKits(v: unknown): OwnKit[] {
  if (!Array.isArray(v)) return [];
  const out: OwnKit[] = [];
  for (const item of v) {
    if (out.length >= MAX_OWN || !item || typeof item !== 'object') continue;
    const o = item as { id?: unknown; name?: unknown; grids?: unknown; last?: unknown };
    if (typeof o.id !== 'string' || !o.id || out.some((k) => k.id === o.id)) continue;
    const grids: Record<string, Grid> = {};
    if (o.grids && typeof o.grids === 'object')
      for (const [key, g] of Object.entries(o.grids as Record<string, unknown>)) {
        const meter = meterOf(key);
        const grid = meter && normalizeGrid(g, meter);
        if (grid) grids[key] = grid;
      }
    const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, NAME_MAX) : '…';
    const last = typeof o.last === 'string' && grids[o.last] ? o.last : undefined;
    out.push({ id: o.id, name, grids, ...(last ? { last } : {}) });
  }
  return out;
}

// ------------------------------------------------------------------ the device's choice

const STORAGE_KEY = 'riffgriff.clickKit';
const OWN_KEY = 'riffgriff.clickOwn';
const hasStorage = typeof localStorage !== 'undefined';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage full or blocked: lasts for this visit
  }
}
function readOwn(): OwnKit[] {
  try {
    return normalizeOwnKits(JSON.parse(read(OWN_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

/** The own metronomes of this device. */
export const ownKits = signal<OwnKit[]>(hasStorage ? readOwn() : []);
/** The metronome sound of this device (both metronomes). */
export const clickKit = signal<KitId>(hasStorage ? normalizeKit(read(STORAGE_KEY)) : DEFAULT_KIT);

export function setClickKit(id: KitId) {
  clickKit.value = id;
  write(STORAGE_KEY, id);
}

export function setOwnKits(list: OwnKit[]) {
  ownKits.value = list;
  write(OWN_KEY, JSON.stringify(list));
  if (!isPreset(clickKit.peek()) && normalizeKit(clickKit.peek(), list) !== clickKit.peek()) setClickKit(DEFAULT_KIT);
}

/** A display name for a kit: the preset's, or the own metronome's. */
export function ownKitOf(kitId: KitId, own: OwnKit[] = ownKits.peek()): OwnKit | undefined {
  return isPreset(kitId) ? undefined : own.find((o) => ownKitId(o.id) === kitId);
}
