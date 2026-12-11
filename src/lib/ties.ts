// Ties and slurs in the notation editor. A tie (Haltebogen) joins a note to the same pitch in the next beat of its
// voice, also across the bar line: on the model the later note has `isTieDestination`. A slur (Bindebogen, Guitar Pro's
// legato) spans beats: `isLegatoOrigin` on every beat but the last. Both survive the GP7 round trip.
import * as alphaTab from '@coderline/alphatab';
import { type NoteRef, addNote, beatAt, moveToString, noteAt, pitchOf } from './edit';

type Score = alphaTab.model.Score;
type Beat = alphaTab.model.Beat;
type Note = alphaTab.model.Note;

const isFree = (b: Beat) => b.isEmpty || b.notes.length === 0;

/** The beat after this one in its voice, in the next bar if it is the last (not an empty voice). */
export function beatAfter(beat: Beat): Beat | null {
  const voice = beat.voice;
  const next = voice.beats[beat.index + 1];
  if (next) return next;
  const bar = voice.bar.staff.bars[voice.bar.index + 1];
  const first = bar?.voices[voice.index]?.beats[0];
  return first && !first.isEmpty ? first : null;
}

/** The note this one is tied to (the same pitch in the next beat with a tie), or null. */
export function tiedTo(note: Note): Note | null {
  const next = beatAfter(note.beat);
  return next?.notes.find((n) => n.isTieDestination && pitchOf(n) === pitchOf(note)) ?? null;
}

/**
 * Ties the selected note to the next beat, or takes the tie away. The next beat gets the same pitch if it doesn't
 * have it (a rest becomes that note), on the same string where it can. Returns the selection (unchanged), or null if
 * there is no next beat or the note can't go there.
 */
export function toggleTie(score: Score, r: NoteRef): NoteRef | null {
  const note = noteAt(score, r);
  if (!note) return null;
  const tied = tiedTo(note);
  if (tied) {
    tied.isTieDestination = false;
    return r;
  }
  const next = beatAfter(note.beat);
  if (!next) return null;
  const pitch = pitchOf(note);
  let dest = next.notes.find((n) => pitchOf(n) === pitch) ?? null;
  if (!dest) {
    const taken = next.notes.some((n) => n.isStringed && n.string === note.string);
    if (note.isStringed && !taken) {
      dest = new alphaTab.model.Note();
      dest.string = note.string;
      dest.fret = note.fret;
      next.addNote(dest);
      next.isEmpty = false;
    } else {
      dest = addNote(next, pitch);
    }
    if (!dest) return null;
  } else if (note.isStringed && dest.string !== note.string && !next.notes.some((n) => n.string === note.string)) {
    moveToString(dest, note.string); // a tie stays on its string in the tab
  }
  dest.isTieDestination = true;
  return r;
}

/** The beats from one place to another in a voice (either order, across bars), or [] if they aren't in one voice. */
export function beatsBetween(score: Score, a: NoteRef, b: NoteRef): Beat[] {
  if (a.track !== b.track || a.staff !== b.staff || a.voice !== b.voice) return [];
  const [first, last] = a.bar < b.bar || (a.bar === b.bar && a.beat <= b.beat) ? [a, b] : [b, a];
  const out: Beat[] = [];
  let beat = beatAt(score, first);
  const end = beatAt(score, last);
  while (beat) {
    out.push(beat);
    if (beat === end) return out;
    beat = beatAfter(beat);
  }
  return [];
}

/** True if a slur runs over all these beats (from the first to the last). */
export function isSlurred(beats: Beat[]): boolean {
  return beats.length > 1 && beats.slice(0, -1).every((b) => b.isLegatoOrigin);
}

/** Puts a slur over the beats (at least two, with notes at both ends), or takes it away if there is one. */
export function toggleSlur(beats: Beat[]): boolean {
  if (beats.length < 2 || isFree(beats[0]) || isFree(beats[beats.length - 1])) return false;
  const on = !isSlurred(beats);
  for (const b of beats.slice(0, -1)) b.isLegatoOrigin = on;
  return true;
}

/** The selection's beat and the next one: what a slur goes over when no notes are marked. */
export function slurPair(score: Score, r: NoteRef): Beat[] {
  const beat = beatAt(score, r);
  const next = beat && beatAfter(beat);
  return beat && next ? [beat, next] : [];
}

