// Editing operations on an alphaTab score, for the notation editor. No DOM: they change the model in place;
// the editor then exports the score to Guitar Pro and reads it back (`roundTrip`), so alphaTab recalculates
// everything that depends on the change. Pitches are MIDI numbers as written for the instrument's sound
// without the staff's transposition (guitar: string tuning + capo + fret).
import * as alphaTab from '@coderline/alphatab';

type Score = alphaTab.model.Score;
type Staff = alphaTab.model.Staff;
type Beat = alphaTab.model.Beat;
type Note = alphaTab.model.Note;
type Voice = alphaTab.model.Voice;

/** Where the selection is: a note, or a beat without notes (`note` = -1, a rest). */
export interface NoteRef {
  track: number;
  staff: number;
  bar: number;
  voice: number;
  beat: number;
  note: number;
}

export const MAX_FRET = 24;

export function beatAt(score: Score, r: NoteRef): Beat | null {
  return score.tracks[r.track]?.staves[r.staff]?.bars[r.bar]?.voices[r.voice]?.beats[r.beat] ?? null;
}

export function noteAt(score: Score, r: NoteRef): Note | null {
  return r.note < 0 ? null : (beatAt(score, r)?.notes[r.note] ?? null);
}

export function refOfBeat(beat: Beat, note = -1): NoteRef {
  const voice = beat.voice;
  const bar = voice.bar;
  const staff = bar.staff;
  return { track: staff.track.index, staff: staff.index, bar: bar.index, voice: voice.index, beat: beat.index, note };
}

export function refOfNote(note: Note): NoteRef {
  return refOfBeat(note.beat, note.beat.notes.indexOf(note));
}

// ---------------------------------------------------------------- pitch

const NATURALS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP_ORDER = 'FCGDAEB';
const FLAT_ORDER = 'BEADGCF';

/** Pitch classes of the major scale with this key signature (-7 = 7 flats … 7 = 7 sharps); minor uses the same. */
export function scalePitchClasses(keySignature: number): number[] {
  return 'CDEFGAB'.split('').map((l) => mod12(NATURALS[l] + keyAccidental(l, keySignature)));
}

/** +1, -1 or 0: what the key signature does to a letter. */
function keyAccidental(letter: string, keySignature: number): number {
  if (keySignature > 0 && SHARP_ORDER.slice(0, keySignature).includes(letter)) return 1;
  if (keySignature < 0 && FLAT_ORDER.slice(0, -keySignature).includes(letter)) return -1;
  return 0;
}

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** The next pitch up or down: a semitone, or the next note of the key's scale. */
export function stepPitch(pitch: number, dir: 1 | -1, keySignature: number, diatonic: boolean): number {
  if (!diatonic) return pitch + dir;
  const scale = scalePitchClasses(keySignature);
  let p = pitch + dir;
  while (!scale.includes(mod12(p))) p += dir;
  return p;
}

/** The pitch of a letter (with the key's sharp or flat) closest to `near`; upwards when two are equally close. */
export function letterPitch(letter: string, near: number, keySignature: number): number {
  const pc = mod12(NATURALS[letter] + keyAccidental(letter, keySignature));
  const below = near - mod12(near - pc);
  const above = below === near ? near : below + 12;
  return near - below < above - near ? below : above;
}

/** Name of a pitch as the key spells it: F♯ in G major, G♭ in D♭ major. */
export function pitchName(pitch: number, keySignature: number): string {
  const pc = mod12(pitch);
  for (const l of 'CDEFGAB') {
    if (mod12(NATURALS[l] + keyAccidental(l, keySignature)) === pc) {
      const a = keyAccidental(l, keySignature);
      return l + (a > 0 ? '♯' : a < 0 ? '♭' : '');
    }
  }
  const sharpNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const flatNames = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  return (keySignature < 0 ? flatNames : sharpNames)[pc];
}

/** Open string pitch including the capo; strings are numbered from 1 = lowest, as in alphaTab. */
export function openString(staff: Staff, string: number): number {
  return staff.capo + alphaTab.model.Note.getStringTuning(staff, string);
}

export function pitchOf(note: Note): number {
  if (note.isStringed) return openString(note.beat.voice.bar.staff, note.string) + note.fret;
  return note.octave * 12 + note.tone;
}

/** How far (frets) the hand reaches from where it is without moving. */
export const HAND_REACH = 4;

/**
 * Where the hand is around a beat: the average fret of its fretted notes (without `skip`), else of the beats before
 * and after it in the voice. Null if there are only open strings around (any place is fine then).
 */
export function handPosition(beat: Beat, skip?: Note): number | null {
  const frets = (b: Beat | null | undefined) => (b ? b.notes.filter((n) => n !== skip && n.isStringed && n.fret > 0).map((n) => n.fret) : []);
  let f = frets(beat);
  if (!f.length) f = [...frets(beat.previousBeat), ...frets(beat.nextBeat)];
  return f.length ? f.reduce((a, b) => a + b, 0) / f.length : null;
}

/**
 * String and fret for a pitch. The current string stays if the fret fits and is within reach of the hand
 * (`hand`, see handPosition); else the free string closest to the hand (open strings always count as close), or
 * without a hand position the one with the lowest fret. Null if no free string reaches it.
 */
export function placeOnString(
  pitch: number,
  staff: Staff,
  current: number | null,
  occupied: Set<number>,
  hand: number | null = null,
): { string: number; fret: number } | null {
  const fits = (s: number) => {
    const fret = pitch - openString(staff, s);
    return !occupied.has(s) && fret >= 0 && fret <= MAX_FRET ? fret : null;
  };
  const cost = (fret: number) => (hand === null ? fret : fret === 0 ? 1 : Math.abs(fret - hand));
  if (current !== null) {
    const f = fits(current);
    if (f !== null && (hand === null || f === 0 || Math.abs(f - hand) <= HAND_REACH)) return { string: current, fret: f };
  }
  let best: { string: number; fret: number } | null = null;
  for (let s = 1; s <= staff.tuning.length; s++) {
    const f = fits(s);
    if (f === null) continue;
    if (!best || cost(f) < cost(best.fret) || (cost(f) === cost(best.fret) && f < best.fret)) best = { string: s, fret: f };
  }
  return best;
}

/** Every string a note could be played on instead (free ones, its own included), highest string first. */
export function stringChoices(note: Note): { string: number; fret: number }[] {
  if (!note.isStringed) return [];
  const staff = note.beat.voice.bar.staff;
  const pitch = pitchOf(note);
  const taken = new Set(note.beat.notes.filter((n) => n !== note).map((n) => n.string));
  const out: { string: number; fret: number }[] = [];
  for (let s = staff.tuning.length; s >= 1; s--) {
    const fret = pitch - openString(staff, s);
    if (!taken.has(s) && fret >= 0 && fret <= MAX_FRET) out.push({ string: s, fret });
  }
  return out;
}

/** Plays a note on another string (same pitch). False if it can't go there. */
export function moveToString(note: Note, string: number): boolean {
  const choice = stringChoices(note).find((c) => c.string === string);
  if (!choice) return false;
  note.beat.removeNote(note);
  note.string = choice.string;
  note.fret = choice.fret;
  note.beat.addNote(note);
  return true;
}

/** Moves a note to a pitch. False if a stringed instrument can't play it there (no free string). */
export function setPitch(note: Note, pitch: number): boolean {
  const staff = note.beat.voice.bar.staff;
  if (!note.isStringed) {
    note.octave = Math.floor(pitch / 12);
    note.tone = mod12(pitch);
    return true;
  }
  const occupied = new Set(note.beat.notes.filter((n) => n !== note).map((n) => n.string));
  const place = placeOnString(pitch, staff, note.string, occupied, handPosition(note.beat, note));
  if (!place) return false;
  note.beat.removeNote(note); // keeps the beat's string lookup right
  note.string = place.string;
  note.fret = place.fret;
  note.beat.addNote(note);
  return true;
}

/** Adds a note at a pitch to a beat (turns a rest into a note). Null if it can't be played. */
export function addNote(beat: Beat, pitch: number): Note | null {
  const staff = beat.voice.bar.staff;
  const note = new alphaTab.model.Note();
  if (staff.isStringed) {
    const place = placeOnString(pitch, staff, null, new Set(beat.notes.map((n) => n.string)), handPosition(beat));
    if (!place) return null;
    note.string = place.string;
    note.fret = place.fret;
  } else {
    note.octave = Math.floor(pitch / 12);
    note.tone = mod12(pitch);
  }
  beat.addNote(note);
  beat.isEmpty = false;
  return note;
}

/**
 * The pitch on the staff's middle line (without key signature), for a note typed into a rest: B4 as written in
 * treble clef (a guitar sounds B3), D3 in bass clef (a bass sounds D2).
 */
export function middlePitch(staff: Staff): number {
  const bar = staff.bars[0];
  const top = bar ? CLEF_TOP[bar.clef] : undefined;
  if (top === undefined) return 71 + staff.displayTranspositionPitch;
  const di = top - 4; // the middle line: four half spaces below the top line
  const written = 12 * (Math.floor(di / 7) + 1) + NATURALS[LETTERS[((di % 7) + 7) % 7]];
  return written + staff.displayTranspositionPitch + OTTAVA[bar.clefOttava];
}

/** The key signature in force at a bar (-7 … 7). */
export function keyAt(score: Score, bar: number): number {
  return score.masterBars[bar]?.keySignature ?? 0;
}

// ---------------------------------------------------------------- rhythm

export const DURATIONS = [
  alphaTab.model.Duration.Whole,
  alphaTab.model.Duration.Half,
  alphaTab.model.Duration.Quarter,
  alphaTab.model.Duration.Eighth,
  alphaTab.model.Duration.Sixteenth,
] as const;

export function setDuration(beat: Beat, d: alphaTab.model.Duration) {
  beat.duration = d;
}

export function toggleDot(beat: Beat) {
  beat.dots = beat.dots > 0 ? 0 : 1;
}

function relink(voice: Voice) {
  voice.beats.forEach((b, i) => {
    b.index = i;
    b.voice = voice;
    b.previousBeat = voice.beats[i - 1] ?? null;
    b.nextBeat = voice.beats[i + 1] ?? null;
  });
}

/**
 * Delete: a note goes (the beat becomes a rest if it was the last); a rest is removed from the bar, unless it is
 * the bar's only beat in that voice. Returns where the selection goes next.
 */
export function deleteAt(score: Score, r: NoteRef): NoteRef {
  const beat = beatAt(score, r);
  if (!beat) return r;
  const note = noteAt(score, r);
  if (note) {
    beat.removeNote(note);
    return { ...r, note: beat.notes.length ? Math.min(r.note, beat.notes.length - 1) : -1 };
  }
  const voice = beat.voice;
  if (voice.beats.length <= 1) return r;
  voice.beats.splice(beat.index, 1);
  relink(voice);
  return { ...r, beat: Math.min(r.beat, voice.beats.length - 1), note: voice.beats[Math.min(r.beat, voice.beats.length - 1)].notes.length ? 0 : -1 };
}

/** Inserts a rest of the same length after the selected beat and selects it. */
export function insertRest(score: Score, r: NoteRef): NoteRef {
  const beat = beatAt(score, r);
  if (!beat) return r;
  const rest = new alphaTab.model.Beat();
  rest.duration = beat.duration;
  rest.dots = beat.dots;
  const voice = beat.voice;
  voice.beats.splice(beat.index + 1, 0, rest);
  relink(voice);
  return { ...r, beat: beat.index + 1, note: -1 };
}

// ---------------------------------------------------------------- note input

type Duration = alphaTab.model.Duration;
const WHOLE_TICKS = 3840;

/** Length in ticks of a plain or dotted note value (no tuplets). */
export function ticksOf(d: Duration, dots = 0): number {
  const base = WHOLE_TICKS / d;
  return dots === 1 ? base * 1.5 : dots === 2 ? base * 1.75 : base;
}

/** Rest lengths that add up to `ticks`, longest first (whole … 64th). */
export function restsFor(ticks: number): Duration[] {
  const out: Duration[] = [];
  for (const d of [1, 2, 4, 8, 16, 32, 64] as Duration[]) {
    while (ticks >= ticksOf(d)) {
      out.push(d);
      ticks -= ticksOf(d);
    }
  }
  return out;
}

const isFree = (b: Beat) => b.isEmpty || b.notes.length === 0;

function newBeat(d: Duration, dots = 0): Beat {
  const b = new alphaTab.model.Beat();
  b.duration = d;
  b.dots = dots;
  return b;
}

/**
 * Takes up to `ticks` out of the plain rests that start at beat index `at`, so a long note covers them; what is
 * left of the last one stays as rests. Stops at the next note or tuplet rest.
 */
function useUpRests(voice: Voice, at: number, ticks: number) {
  while (ticks > 0) {
    const next = voice.beats[at];
    if (!next || next.isEmpty || !isFree(next) || next.hasTuplet) return;
    const length = ticksOf(next.duration, next.dots);
    voice.beats.splice(at, 1, ...restsFor(length - ticks).map((r) => newBeat(r)));
    ticks -= length;
  }
}

/**
 * Writes a new note into a voice of a bar. `at` is a beat index: a rest there is filled (a shorter note leaves the
 * rest of its length as rests, a longer one uses up the rests after it, a tuplet rest is just replaced); `insert` puts a new beat before index `at` instead
 * (at = number of beats: at the end). Returns the new note's place, or null if the instrument can't play it; the
 * voice is changed even then, so throw the score away in that case.
 */
export function writeNote(voice: Voice, at: number, insert: boolean, pitch: number, d: Duration): NoteRef | null {
  let beat: Beat;
  if (!insert && voice.beats[at] && isFree(voice.beats[at])) {
    beat = voice.beats[at];
    const tuplet = beat.hasTuplet;
    const left = beat.isEmpty || tuplet ? 0 : ticksOf(beat.duration, beat.dots) - ticksOf(d);
    beat.isEmpty = false;
    if (!tuplet) {
      beat.duration = d;
      beat.dots = 0;
    }
    if (left > 0) voice.beats.splice(at + 1, 0, ...restsFor(left).map((r) => newBeat(r)));
    else useUpRests(voice, at + 1, -left);
  } else {
    beat = newBeat(d);
    voice.beats.splice(Math.min(at, voice.beats.length), 0, beat);
  }
  relink(voice);
  const note = addNote(beat, pitch);
  // Can't be played: the caller throws the changed score away (EditorSession reloads the last state).
  return note ? refOfBeat(beat, beat.notes.indexOf(note)) : null;
}

/** True if a voice already fills its bar's time signature. Needs a score alphaTab has finished. */
function barFull(voice: Voice): boolean {
  const got = voice.beats.reduce((sum, b) => sum + (b.isEmpty ? 0 : b.playbackDuration), 0);
  return got >= voice.bar.masterBar.calculateDuration(false);
}

/** The selected beat is the last one of a full bar: typing goes on after the bar line. */
function atFullEnd(beat: Beat): boolean {
  return !isFree(beat) && beat.index === beat.voice.beats.length - 1 && barFull(beat.voice);
}

/**
 * Typing a note after the selection: a selected rest is filled; else the next rest in the bar right after it;
 * else, at the end of a full bar, the rest that starts the next bar; else a new beat goes in after it.
 */
export function typeNote(score: Score, r: NoteRef, pitch: number, d: Duration): NoteRef | null {
  const beat = beatAt(score, r);
  if (!beat) return null;
  const voice = beat.voice;
  if (isFree(beat)) return writeNote(voice, beat.index, false, pitch, d);
  const next = voice.beats[beat.index + 1];
  if (next && isFree(next)) return writeNote(voice, next.index, false, pitch, d);
  if (atFullEnd(beat)) {
    const first = voice.bar.staff.bars[voice.bar.index + 1]?.voices[voice.index]?.beats[0];
    if (first && isFree(first)) return writeNote(first.voice, 0, false, pitch, d);
  }
  return writeNote(voice, beat.index + 1, true, pitch, d);
}

/** Typing at the end of the full last bar: the piece needs a new bar first (then `typeNote` writes into it). */
export function needsNewBar(score: Score, r: NoteRef): boolean {
  const beat = beatAt(score, r);
  return !!beat && beat.voice.bar.index === beat.voice.bar.staff.bars.length - 1 && atFullEnd(beat);
}

/** The pitch of the note before a place in the voice (for the octave of a typed letter), or null. */
export function pitchBefore(score: Score, r: NoteRef): number | null {
  let ref: NoteRef | null = r;
  while (ref) {
    const b = beatAt(score, ref);
    if (b && b.notes.length) return pitchOf(b.notes[ref.note >= 0 ? ref.note : 0]);
    ref = neighbour(score, ref, -1);
  }
  return null;
}

// Staff positions: a diatonic index is octave * 7 + letter (C = 0 … B = 6); the top line of each clef.
const LETTERS = 'CDEFGAB';
const CLEF_TOP: Partial<Record<alphaTab.model.Clef, number>> = {
  [alphaTab.model.Clef.G2]: 5 * 7 + 3, // F5
  [alphaTab.model.Clef.F4]: 3 * 7 + 5, // A3
  [alphaTab.model.Clef.C3]: 4 * 7 + 4, // G4
  [alphaTab.model.Clef.C4]: 4 * 7 + 2, // E4
};
const OTTAVA: Record<alphaTab.model.Ottavia, number> = {
  [alphaTab.model.Ottavia._15ma]: 24,
  [alphaTab.model.Ottavia._8va]: 12,
  [alphaTab.model.Ottavia.Regular]: 0,
  [alphaTab.model.Ottavia._8vb]: -12,
  [alphaTab.model.Ottavia._15mb]: -24,
};

/**
 * The pitch written on a staff position of a bar: `steps` half spaces below the top line (negative = above),
 * with the key signature's sharp or flat. Null on a staff without pitches (percussion).
 */
export function pitchAtStep(score: Score, bar: alphaTab.model.Bar, steps: number): number | null {
  const top = CLEF_TOP[bar.clef];
  if (top === undefined || bar.staff.isPercussion) return null;
  const di = top - steps;
  const letter = LETTERS[((di % 7) + 7) % 7];
  const octave = Math.floor(di / 7);
  const written = 12 * (octave + 1) + NATURALS[letter] + keyAccidental(letter, keyAt(score, bar.index));
  return written + bar.staff.displayTranspositionPitch + OTTAVA[bar.clefOttava];
}

/** The previous or next beat in the same voice, across bars; its first note, or -1 for a rest. */
export function neighbour(score: Score, r: NoteRef, dir: 1 | -1): NoteRef | null {
  const staff = score.tracks[r.track]?.staves[r.staff];
  if (!staff) return null;
  let bar = r.bar;
  let beat = r.beat + dir;
  while (bar >= 0 && bar < staff.bars.length) {
    const beats = staff.bars[bar].voices[r.voice]?.beats ?? [];
    if (beat >= 0 && beat < beats.length) {
      if (!beats[beat].isEmpty) return { ...r, bar, beat, note: beats[beat].notes.length ? 0 : -1 };
      beat += dir;
      continue;
    }
    bar += dir;
    const next = staff.bars[bar]?.voices[r.voice]?.beats ?? [];
    beat = dir > 0 ? 0 : next.length - 1;
  }
  return null;
}

export interface BarProblem {
  /** Bar index (0-based). */
  bar: number;
  voice: number;
  /** Length of the voice and of the bar, in quarter notes. */
  got: number;
  expected: number;
}

/**
 * Bars whose voices don't add up to the time signature (too long or too short), for one track. Needs a score
 * alphaTab has finished (`roundTrip` or freshly loaded). The first bar may be a pickup (anacrusis) and be short.
 */
export function barProblems(score: Score, track: number): BarProblem[] {
  const out: BarProblem[] = [];
  const tr = score.tracks[track];
  if (!tr) return out;
  for (const staff of tr.staves) {
    staff.bars.forEach((bar, i) => {
      const mb = bar.masterBar;
      const expected = mb.calculateDuration(false);
      for (const voice of bar.voices) {
        if (voice.isEmpty || voice.beats.every((b) => b.isEmpty)) continue;
        const got = voice.beats.reduce((sum, b) => sum + (b.isEmpty ? 0 : b.playbackDuration), 0);
        if (got === expected || (mb.isAnacrusis && got < expected)) continue;
        if (out.some((p) => p.bar === i && p.voice === voice.index)) continue;
        out.push({ bar: i, voice: voice.index, got: got / QUARTER, expected: expected / QUARTER });
      }
    });
  }
  return out.sort((a, b) => a.bar - b.bar || a.voice - b.voice);
}

const QUARTER = 960; // alphaTab's ticks per quarter note

// ---------------------------------------------------------------- files

/** Writes the score as Guitar Pro 7 (.gp). */
export function exportGp(score: Score): Uint8Array {
  return new alphaTab.exporter.Gp7Exporter().export(score, new alphaTab.Settings());
}

export function importScore(bytes: Uint8Array): Score {
  return alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes, new alphaTab.Settings());
}

/** Exports and reads back: the score as it will be saved, with everything alphaTab derives recalculated. */
export function roundTrip(score: Score): { score: Score; bytes: Uint8Array } {
  const bytes = exportGp(score);
  return { score: importScore(bytes), bytes };
}
