// A second voice in the notation editor: notes of other lengths at the same time (a bass under eighths). alphaTab wants
// the same number of voices in every bar of a staff, so a new voice is added to all of them, empty (one beat marked
// `isEmpty`); a bar's voice gets rests filling the bar once something is written into it, and goes back to empty when
// it holds nothing but rests (`tidyVoices`). Times are alphaTab ticks from the bar start (`playbackStart`), so these
// need a score alphaTab has finished (the editor's state after each edit).
import * as alphaTab from '@coderline/alphatab';
import { type NoteRef, addNote, refOfBeat, restsFor, ticksOf } from './edit';

type Score = alphaTab.model.Score;
type Staff = alphaTab.model.Staff;
type Voice = alphaTab.model.Voice;
type Beat = alphaTab.model.Beat;
type Duration = alphaTab.model.Duration;

/** Voices the editor offers (Guitar Pro has up to four). */
export const MAX_VOICES = 2;

const isRest = (b: Beat) => b.isEmpty || b.notes.length === 0;
const isEmptyVoice = (v: Voice) => v.beats.every((b) => b.isEmpty);

function relink(voice: Voice) {
  voice.beats.forEach((b, i) => {
    b.index = i;
    b.voice = voice;
    b.previousBeat = voice.beats[i - 1] ?? null;
    b.nextBeat = voice.beats[i + 1] ?? null;
  });
}

function emptyBeat(): Beat {
  const b = new alphaTab.model.Beat();
  b.isEmpty = true;
  return b;
}

function rest(d: Duration): Beat {
  const b = new alphaTab.model.Beat();
  b.duration = d;
  return b;
}

/** Gives every bar of the staff at least `count` voices (new ones empty). */
export function ensureVoices(staff: Staff, count: number) {
  for (const bar of staff.bars) {
    while (bar.voices.length < count) {
      const v = new alphaTab.model.Voice();
      v.addBeat(emptyBeat());
      bar.addVoice(v);
    }
  }
}

/** Length of a bar in ticks (its time signature). */
function barTicks(voice: Voice): number {
  const mb = voice.bar.masterBar;
  return mb.timeSignatureNumerator * ticksOf(mb.timeSignatureDenominator as Duration);
}

/** An empty voice becomes rests filling the bar; with timing set, as alphaTab would (start, length in ticks). */
function fillWithRests(voice: Voice) {
  if (!isEmptyVoice(voice)) return;
  voice.beats.splice(0, voice.beats.length, ...restsFor(barTicks(voice)).map(rest));
  relink(voice);
  setTimes(voice);
}

/** Start and length of each beat (plain lengths; tuplets keep what alphaTab worked out). */
function setTimes(voice: Voice) {
  let t = 0;
  for (const b of voice.beats) {
    if (!b.hasTuplet || b.playbackDuration <= 0) b.playbackDuration = b.isEmpty ? 0 : ticksOf(b.duration, b.dots);
    b.playbackStart = t;
    t += b.playbackDuration;
  }
}

/**
 * Voices of a bar that hold nothing but rests (beyond the first) become empty again, except the one at `keep` (where
 * the selection is). True if something changed.
 */
export function tidyVoices(score: Score, keep?: NoteRef | null): boolean {
  let changed = false;
  for (const tr of score.tracks) {
    for (const st of tr.staves) {
      for (const bar of st.bars) {
        bar.voices.forEach((v, i) => {
          if (i === 0 || isEmptyVoice(v) || !v.beats.every(isRest)) return;
          if (keep && keep.track === tr.index && keep.staff === st.index && keep.bar === bar.index && keep.voice === i) return;
          v.beats.splice(0, v.beats.length, emptyBeat());
          relink(v);
          changed = true;
        });
      }
    }
  }
  return changed;
}

/** True if this voice of the bar has nothing in it yet (not even rests). */
export function voiceIsEmpty(voice: Voice | undefined): boolean {
  return !voice || isEmptyVoice(voice);
}

/**
 * Makes a rest start exactly at `t` (splitting the rest around it) and returns its index, or null if a note is
 * sounding there. A note beat starting at `t` is returned as it is.
 */
function beatStartingAt(voice: Voice, t: number): number | null {
  for (let i = 0; i < voice.beats.length; i++) {
    const b = voice.beats[i];
    const start = b.playbackStart;
    const end = start + b.playbackDuration;
    if (start === t) return i;
    if (t > start && t < end) {
      if (!isRest(b) || b.hasTuplet) return null;
      const before = restsFor(t - start).map(rest);
      const after = restsFor(end - t).map(rest);
      voice.beats.splice(i, 1, ...before, ...after);
      relink(voice);
      setTimes(voice);
      return i + before.length;
    }
  }
  return null;
}

/** Template for a new beat's length: a plain duration, or a copy of another beat's (keeps tuplets). */
export type Length = { duration: Duration; dots: number } | { like: Beat };

function lengthTicks(len: Length): number {
  return 'like' in len ? len.like.playbackDuration : ticksOf(len.duration, len.dots);
}

function applyLength(b: Beat, len: Length) {
  if ('like' in len) {
    b.duration = len.like.duration;
    b.dots = len.like.dots;
    b.tupletNumerator = len.like.tupletNumerator;
    b.tupletDenominator = len.like.tupletDenominator;
  } else {
    b.duration = len.duration;
    b.dots = len.dots;
  }
}

/**
 * Writes a note into a voice at time `t` with a length: it joins a chord starting there, or takes the place of the
 * rests from there on (what is left of them stays rest). Null if a note sounds there or the rests are too short.
 */
export function writeAt(voice: Voice, t: number, len: Length, pitch: number): NoteRef | null {
  const beat = placeBeat(voice, t, len);
  const n = beat && addNote(beat, pitch);
  return n ? refOfBeat(beat, beat.notes.indexOf(n)) : null;
}

/** The beat a note at time `t` goes into: a chord starting there, or a new beat of length `len` in place of rests. */
function placeBeat(voice: Voice, t: number, len: Length): Beat | null {
  fillWithRests(voice);
  const i = beatStartingAt(voice, t);
  if (i === null) return null;
  const at = voice.beats[i];
  if (!isRest(at)) return at;
  const need = lengthTicks(len);
  let have = 0;
  let j = i;
  while (j < voice.beats.length && have < need && isRest(voice.beats[j]) && !voice.beats[j].hasTuplet) {
    have += voice.beats[j].playbackDuration;
    j++;
  }
  if (have < need) return null;
  const beat = new alphaTab.model.Beat();
  applyLength(beat, len);
  voice.beats.splice(i, j - i, beat, ...restsFor(have - need).map(rest));
  relink(voice);
  return beat;
}

/** The beat of another voice of the same bar sounding at the selected beat's time (the bar filled with rests if
 * that voice is empty there), so the selection can move into it. Adds the voice to the staff if needed. */
export function sameTimeIn(score: Score, r: NoteRef, voiceIndex: number): NoteRef | null {
  const staff = score.tracks[r.track]?.staves[r.staff];
  const from = staff?.bars[r.bar]?.voices[r.voice]?.beats[r.beat];
  if (!staff || !from) return null;
  ensureVoices(staff, voiceIndex + 1);
  const voice = staff.bars[r.bar].voices[voiceIndex];
  fillWithRests(voice);
  const t = from.playbackStart;
  // A rest around that time is split so one starts there; a note sounding there is selected as it is.
  const i = beatStartingAt(voice, t);
  const b =
    (i !== null ? voice.beats[i] : null) ??
    voice.beats.find((x) => x.playbackStart <= t && t < x.playbackStart + Math.max(x.playbackDuration, 1)) ??
    voice.beats[0];
  return refOfBeat(b, b.notes.length ? 0 : -1);
}

/**
 * Moves the selected note into another voice at the same time, with `len` (default: the length it had). Its beat
 * keeps its other notes, or becomes a rest. Null if the other voice has a note sounding there or no room.
 */
export function moveToVoice(score: Score, r: NoteRef, voiceIndex: number, len?: Length): NoteRef | null {
  const staff = score.tracks[r.track]?.staves[r.staff];
  const beat = staff?.bars[r.bar]?.voices[r.voice]?.beats[r.beat];
  const note = beat?.notes[r.note];
  if (!staff || !beat || !note || voiceIndex === r.voice) return null;
  ensureVoices(staff, voiceIndex + 1);
  const target = staff.bars[r.bar].voices[voiceIndex];
  // Default length: the note's own, as a plain value (a lone tuplet note in the other voice would not add up).
  const nb = placeBeat(target, beat.playbackStart, len ?? { duration: beat.duration, dots: beat.dots });
  // The note keeps its string and fret; a chord there must not use that string already.
  if (!nb || (note.isStringed && nb.notes.some((n) => n.string === note.string))) return null;
  beat.removeNote(note);
  nb.addNote(note);
  nb.isEmpty = false;
  return refOfBeat(nb, nb.notes.indexOf(note));
}

/**
 * Changes the length of a beat in a voice beyond the first and lets the rests after it make room or fill the gap.
 * False if the notes after it leave no room.
 */
export function fitLength(beat: Beat, len: Length): boolean {
  const voice = beat.voice;
  const old = beat.playbackDuration;
  const need = lengthTicks(len);
  let have = old;
  let j = beat.index + 1;
  while (have < need && j < voice.beats.length && isRest(voice.beats[j]) && !voice.beats[j].hasTuplet) {
    have += voice.beats[j].playbackDuration;
    j++;
  }
  if (have < need) return false;
  applyLength(beat, len);
  voice.beats.splice(beat.index + 1, j - beat.index - 1, ...restsFor(have - need).map(rest));
  relink(voice);
  return true;
}
