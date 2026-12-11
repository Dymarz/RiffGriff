// New pieces from scratch and the piece's own settings (panel section "Piece" in the editor): an empty score for a
// guitar or bass, its file name, and changes of title, tempo, time signature, key, capo, tuning and instrument on an
// existing score. Changes work on the alphaTab model in place; the editor then exports and reads back as usual.
// Changes "from bar 1" reach up to the first bar that had another value already (changes inside the piece stay).
import * as alphaTab from '@coderline/alphatab';
import { exportGp, pitchOf, placeOnString, restsFor, ticksOf } from './edit';
import type { LibraryKey } from './library';

type Score = alphaTab.model.Score;
type Duration = alphaTab.model.Duration;

export type Instrument = 'guitar' | 'bass';

export interface TuningPreset {
  id: string;
  instrument: Instrument;
  /** MIDI pitches, highest string first (as alphaTab's `Staff.tuning`). */
  pitches: number[];
}

export const TUNINGS: TuningPreset[] = [
  { id: 'standard', instrument: 'guitar', pitches: [64, 59, 55, 50, 45, 40] },
  { id: 'dropD', instrument: 'guitar', pitches: [64, 59, 55, 50, 45, 38] },
  { id: 'halfDown', instrument: 'guitar', pitches: [63, 58, 54, 49, 44, 39] },
  { id: 'dadgad', instrument: 'guitar', pitches: [62, 57, 55, 50, 45, 38] },
  { id: 'openG', instrument: 'guitar', pitches: [62, 59, 55, 50, 43, 38] },
  { id: 'bass4', instrument: 'bass', pitches: [43, 38, 33, 28] },
  { id: 'bassDropD', instrument: 'bass', pitches: [43, 38, 33, 26] },
  { id: 'bass5', instrument: 'bass', pitches: [43, 38, 33, 28, 23] },
];

/** Time signatures offered: [numerator, denominator]. */
export const METERS: [number, number][] = [[2, 4], [3, 4], [4, 4], [5, 4], [6, 8], [9, 8], [12, 8], [2, 2]];

export const MIN_TEMPO = 20;
export const MAX_TEMPO = 300;
export const MAX_CAPO = 12;
/** Empty bars a new piece starts with; typing past the last one adds more. */
export const NEW_BARS = 8;

const PROGRAM: Record<Instrument, number> = { guitar: 25, bass: 33 }; // acoustic steel guitar, electric bass (finger)
const CLEF: Record<Instrument, alphaTab.model.Clef> = { guitar: alphaTab.model.Clef.G2, bass: alphaTab.model.Clef.F4 };
const TRACK_NAME: Record<Instrument, string> = { guitar: 'Guitar', bass: 'Bass' };

/** What a new piece starts with; also what "Last used" remembers (without title and artist). */
export interface Setup {
  instrument: Instrument;
  tuning: number[];
  capo: number;
  /** -7 (7 flats) … 7 (7 sharps). */
  key: number;
  meter: [number, number];
  tempo: number;
}

export function defaultSetup(instrument: Instrument): Setup {
  return {
    instrument,
    tuning: TUNINGS.find((t) => t.instrument === instrument)!.pitches,
    capo: 0,
    key: 0,
    meter: [4, 4],
    tempo: 100,
  };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));
const sameList = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** A setup read back from storage, or null if it doesn't make sense (unknown instrument, bad numbers). */
export function parseSetup(v: unknown): Setup | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (o.instrument !== 'guitar' && o.instrument !== 'bass') return null;
  const nums = (x: unknown) => Array.isArray(x) && x.every((n) => Number.isInteger(n));
  if (!nums(o.tuning) || !(o.tuning as number[]).length || !nums(o.meter) || (o.meter as number[]).length !== 2) return null;
  const [num, den] = o.meter as number[];
  if (num < 1 || num > 32 || ![1, 2, 4, 8, 16, 32].includes(den)) return null;
  return {
    instrument: o.instrument,
    tuning: o.tuning as number[],
    capo: clamp(Number(o.capo) || 0, 0, MAX_CAPO),
    key: clamp(Number(o.key) || 0, -7, 7),
    meter: [num, den],
    tempo: clamp(Number(o.tempo) || 100, MIN_TEMPO, MAX_TEMPO),
  };
}

export function sameSetup(a: Setup, b: Setup): boolean {
  return (
    a.instrument === b.instrument && sameList(a.tuning, b.tuning) && a.capo === b.capo && a.key === b.key &&
    sameList(a.meter, b.meter) && a.tempo === b.tempo
  );
}

/** The rests that fill a bar of this time signature. */
function barRests(num: number, den: number): Duration[] {
  return restsFor(ticksOf(den as Duration) * num);
}

function fillWithRests(voice: alphaTab.model.Voice, rests: Duration[]) {
  voice.beats.length = 0;
  for (const d of rests) {
    const b = new alphaTab.model.Beat();
    b.duration = d;
    voice.addBeat(b);
  }
}

/** An empty score: one track for the instrument, `bars` bars of rests. Finished, ready to export. */
export function buildScore(setup: Setup, title: string, artist = '', bars = NEW_BARS): Score {
  const settings = new alphaTab.Settings();
  const score = new alphaTab.model.Score();
  score.title = title;
  score.artist = artist;
  const track = new alphaTab.model.Track();
  track.name = TRACK_NAME[setup.instrument];
  track.playbackInfo.program = PROGRAM[setup.instrument];
  track.playbackInfo.primaryChannel = 0;
  track.playbackInfo.secondaryChannel = 1;
  score.addTrack(track);
  const staff = new alphaTab.model.Staff();
  staff.stringTuning.tunings = [...setup.tuning];
  staff.capo = setup.capo;
  staff.displayTranspositionPitch = -12; // guitar and bass are written an octave above how they sound
  staff.showTablature = true;
  staff.showStandardNotation = true;
  track.addStaff(staff);
  const [num, den] = setup.meter;
  for (let i = 0; i < bars; i++) {
    const mb = new alphaTab.model.MasterBar();
    mb.timeSignatureNumerator = num;
    mb.timeSignatureDenominator = den;
    if (i === 0) mb.tempoAutomations.push(alphaTab.model.Automation.buildTempoAutomation(false, 0, setup.tempo, 2));
    score.addMasterBar(mb);
    const bar = new alphaTab.model.Bar();
    bar.clef = CLEF[setup.instrument];
    bar.keySignature = setup.key as alphaTab.model.KeySignature;
    staff.addBar(bar);
    const voice = new alphaTab.model.Voice();
    bar.addVoice(voice);
    fillWithRests(voice, barRests(num, den));
  }
  score.finish(settings);
  return score;
}

/** The Guitar Pro 7 file of a new, empty piece. */
export function newScoreFile(setup: Setup, title: string, artist = ''): Uint8Array {
  return exportGp(buildScore(setup, title, artist));
}

// ---------------------------------------------------------------- file name

/** A file name for a title: characters Windows and macOS refuse become "-", without dots or spaces at the ends. */
export function fileTitle(title: string): string {
  return title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '')
    .slice(0, 120);
}

/**
 * The path for a new piece in `folder` ('' = the top folder): "<title>.gp", or "<title> 2.gp" … if that name is
 * taken (compared without case: Windows and macOS treat "a.gp" and "A.gp" as one file).
 */
export function newFilePath(title: string, folder: string, taken: Iterable<string>, fallback: string): LibraryKey {
  const used = new Set([...taken].map((p) => p.toLowerCase()));
  const base = fileTitle(title) || fallback;
  const dir = folder ? `${folder.replace(/\/+$/, '')}/` : '';
  for (let n = 1; ; n++) {
    const path = `${dir}${base}${n > 1 ? ` ${n}` : ''}.gp`;
    if (!used.has(path.toLowerCase())) return path;
  }
}

/** Every folder that holds library entries, with its parents, sorted ('' = the top folder comes first). */
export function foldersOf(paths: Iterable<LibraryKey>): string[] {
  const out = new Set<string>(['']);
  for (const p of paths) {
    const parts = p.replace(/\/$/, '').split('/');
    for (let i = 1; i < parts.length; i++) out.add(parts.slice(0, i).join('/'));
  }
  return [...out].sort((a, b) => a.localeCompare(b));
}

// ---------------------------------------------------------------- reading a score's settings

export function instrumentOf(score: Score, track: number): Instrument {
  const p = score.tracks[track]?.playbackInfo.program ?? 0;
  return p >= 32 && p <= 39 ? 'bass' : 'guitar';
}

/** The settings in force at bar 1 of a track. */
export function setupOf(score: Score, track: number): Setup {
  const staff = score.tracks[track].staves[0];
  const mb = score.masterBars[0];
  const tempo = mb?.tempoAutomations.find((a) => a.ratioPosition === 0)?.value ?? score.tempo;
  return {
    instrument: instrumentOf(score, track),
    tuning: [...staff.tuning],
    capo: staff.capo,
    key: (staff.bars[0]?.keySignature as number) ?? 0,
    meter: [mb?.timeSignatureNumerator ?? 4, mb?.timeSignatureDenominator ?? 4],
    tempo: Math.round(tempo),
  };
}

/** True if any track has a note: a piece without any is new (its "Piece" section opens by itself). */
export function hasNotes(score: Score): boolean {
  return score.tracks.some((tr) => tr.staves.some((st) => st.bars.some((b) => b.voices.some((v) => v.beats.some((x) => x.notes.length > 0)))));
}

export function tuningPreset(pitches: number[]): TuningPreset | null {
  return TUNINGS.find((t) => sameList(t.pitches, pitches)) ?? null;
}

// ---------------------------------------------------------------- changes from bar 1

/** How many bars from the first one have the same value as the first: the span a change "from bar 1" covers. */
function spanFromStart<T>(n: number, valueAt: (i: number) => T): number {
  const first = valueAt(0);
  let i = 1;
  while (i < n && valueAt(i) === first) i++;
  return i;
}

export function setTempo(score: Score, bpm: number) {
  const value = clamp(bpm, MIN_TEMPO, MAX_TEMPO);
  const mb = score.masterBars[0];
  if (!mb) return;
  const a = mb.tempoAutomations.find((x) => x.ratioPosition === 0);
  if (a) a.value = value;
  else mb.tempoAutomations.unshift(alphaTab.model.Automation.buildTempoAutomation(false, 0, value, 2));
}

/**
 * A new time signature from bar 1. Bars that hold only rests are filled with rests of the new length; bars with
 * notes stay as they are (the bar check then shows where they no longer add up).
 */
export function setMeter(score: Score, num: number, den: number) {
  const mbs = score.masterBars;
  const n = spanFromStart(mbs.length, (i) => `${mbs[i].timeSignatureNumerator}/${mbs[i].timeSignatureDenominator}`);
  const rests = barRests(num, den);
  for (let i = 0; i < n; i++) {
    mbs[i].timeSignatureNumerator = num;
    mbs[i].timeSignatureDenominator = den;
    mbs[i].timeSignatureCommon = false;
    for (const track of score.tracks) {
      for (const staff of track.staves) {
        const voice = staff.bars[i]?.voices[0];
        if (voice && voice.beats.every((b) => b.notes.length === 0)) fillWithRests(voice, rests);
      }
    }
  }
}

/** A new key signature from bar 1, in every track (major or minor stays). */
export function setKey(score: Score, key: number) {
  const ks = clamp(key, -7, 7) as alphaTab.model.KeySignature;
  for (const track of score.tracks) {
    for (const staff of track.staves) {
      const bars = staff.bars;
      const n = spanFromStart(bars.length, (i) => bars[i].keySignature);
      for (let i = 0; i < n; i++) bars[i].keySignature = ks;
    }
  }
}

/** A capo for a track. The tab stays as it is, so the notes sound (and are written) higher or lower. */
export function setCapo(score: Score, track: number, capo: number) {
  for (const staff of score.tracks[track]?.staves ?? []) staff.capo = clamp(capo, 0, MAX_CAPO);
}

/**
 * New string tuning for a track; every note keeps its pitch and gets a string and fret in the new tuning (the
 * same string where it fits). Returns how many notes have no place in it; then the score must be thrown away.
 */
export function retune(score: Score, track: number, pitches: number[]): number {
  let lost = 0;
  for (const staff of score.tracks[track]?.staves ?? []) {
    if (!staff.isStringed) continue;
    const old = new Map<alphaTab.model.Note, number>();
    for (const bar of staff.bars) for (const v of bar.voices) for (const b of v.beats) for (const n of b.notes) old.set(n, pitchOf(n));
    const before = staff.tuning; // highest string first; alphaTab numbers strings from 1 = lowest
    staff.stringTuning.tunings = [...pitches];
    /** The string with the same open pitch as string `n` had (a note stays where it was), else null. */
    const sameString = (n: number) => {
      const i = pitches.indexOf(before[before.length - n]);
      return i < 0 ? null : pitches.length - i;
    };
    for (const bar of staff.bars) {
      for (const v of bar.voices) {
        for (const beat of v.beats) {
          const notes = [...beat.notes];
          for (const n of notes) beat.removeNote(n);
          const occupied = new Set<number>();
          for (const n of notes) {
            const keep = sameString(n.string);
            const place = placeOnString(old.get(n)!, staff, keep, occupied, null);
            if (!place) {
              lost++;
              continue;
            }
            n.string = place.string;
            n.fret = place.fret;
            occupied.add(place.string);
            beat.addNote(n);
          }
        }
      }
    }
  }
  return lost;
}

/**
 * Makes a track a guitar or a bass: its sound, clef, name (if it still has the default name) and a standard tuning
 * of the instrument. Returns how many notes don't fit the new tuning (then throw the score away).
 */
export function setInstrument(score: Score, track: number, instrument: Instrument, pitches?: number[]): number {
  const tr = score.tracks[track];
  if (!tr) return 0;
  const lost = retune(score, track, pitches ?? defaultSetup(instrument).tuning);
  if (lost) return lost;
  // Guitar Pro files also set the sound with an automation on the first beat, which wins over the track's program.
  const was = tr.playbackInfo.program;
  tr.playbackInfo.program = PROGRAM[instrument];
  for (const staff of tr.staves) {
    for (const bar of staff.bars) {
      for (const v of bar.voices) {
        for (const b of v.beats) {
          for (const a of b.automations) {
            if (a.type === alphaTab.model.AutomationType.Instrument && a.value === was) a.value = PROGRAM[instrument];
          }
        }
      }
    }
  }
  if (Object.values(TRACK_NAME).includes(tr.name)) tr.name = TRACK_NAME[instrument];
  for (const staff of tr.staves) for (const bar of staff.bars) bar.clef = CLEF[instrument];
  return 0;
}

// ---------------------------------------------------------------- "Last used" (per device)

const LAST_KEY = 'riffgriff.newPiece';
/** Pieces created on this device that still pass their settings on to "Last used" when they change. */
const KEEP_PATHS = 20;

interface LastUsed {
  setup: Setup | null;
  /** The folder the last piece went into ('' = the top folder). */
  folder: string;
  paths: string[];
}

export function lastUsed(): LastUsed {
  try {
    const o = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null') as Record<string, unknown> | null;
    if (!o) return { setup: null, folder: '', paths: [] };
    return {
      setup: parseSetup(o.setup),
      folder: typeof o.folder === 'string' ? o.folder : '',
      paths: Array.isArray(o.paths) ? o.paths.filter((p): p is string => typeof p === 'string') : [],
    };
  } catch {
    return { setup: null, folder: '', paths: [] };
  }
}

/** Remembers the settings of a new piece (with its folder and path), or a later change of a piece made here. */
export function rememberSetup(setup: Setup, created?: { folder: string; path: LibraryKey }) {
  const last = lastUsed();
  const next: LastUsed = created
    ? { setup, folder: created.folder, paths: [created.path, ...last.paths.filter((p) => p !== created.path)].slice(0, KEEP_PATHS) }
    : { ...last, setup };
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(next));
  } catch {
    // storage full or off: "Last used" just isn't remembered
  }
}

/** True if the piece was created on this device (its setting changes then update "Last used"). */
export function createdHere(path: LibraryKey): boolean {
  return lastUsed().paths.includes(path);
}
