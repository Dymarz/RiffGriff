import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import {
  addNote, barProblems, handPosition, moveToString, stringChoices, beatAt, deleteAt, insertRest, letterPitch, neighbour, noteAt, pitchName, pitchOf, placeOnString,
  needsNewBar, pitchAtStep, pitchBefore, restsFor, roundTrip, scalePitchClasses, setPitch, stepPitch, ticksOf, toggleDot, typeNote,
  writeNote, type NoteRef,
} from './edit';

/** A guitar piece in G major: voice 1 melody, voice 2 bass (as in classical guitar music). */
function score(v1: string[], v2?: string[]) {
  const tex = `.
\\track "Guitar"
\\staff {score}
\\tuning (E4 B3 G3 D3 A2 E2)
\\ks G \\ts 4 4
\\voice ${v1.join(' | ')}
${v2 ? `\\voice ${v2.join(' | ')}` : ''}`;
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, new alphaTab.Settings());
  return importer.readScore();
}

const at = (bar: number, beat: number, note = 0, voice = 0): NoteRef => ({ track: 0, staff: 0, bar, voice, beat, note });

describe('pitch', () => {
  it('knows the scale of a key signature', () => {
    expect(scalePitchClasses(0)).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(scalePitchClasses(1)).toEqual([0, 2, 4, 6, 7, 9, 11]); // G major: F♯
    expect(scalePitchClasses(-1)).toEqual([0, 2, 4, 5, 7, 9, 10]); // F major: B♭
  });

  it('steps through the scale or by semitones', () => {
    expect(stepPitch(64, 1, 1, true)).toBe(66); // E → F♯ in G major
    expect(stepPitch(66, -1, 1, true)).toBe(64);
    expect(stepPitch(65, 1, 1, true)).toBe(66); // an F♮ goes to the scale's F♯
    expect(stepPitch(64, 1, 1, false)).toBe(65);
  });

  it('finds the nearest pitch of a letter, with the key signature', () => {
    expect(letterPitch('C', 62, 0)).toBe(60);
    expect(letterPitch('F', 62, 1)).toBe(66); // F means F♯ in G major
    expect(letterPitch('A', 64, 0)).toBe(69); // A is 5 up, 7 down
    expect(letterPitch('E', 64, 0)).toBe(64);
  });

  it('names pitches the way the key spells them', () => {
    expect(pitchName(66, 1)).toBe('F♯');
    expect(pitchName(70, -1)).toBe('B♭');
    expect(pitchName(61, 0)).toBe('C♯');
    expect(pitchName(61, -2)).toBe('D♭');
  });

  it('keeps the string if it can, else takes the lowest fret', () => {
    const s = score(['0.3.1']);
    const staff = s.tracks[0].staves[0];
    expect(placeOnString(57, staff, 3, new Set())).toEqual({ string: 3, fret: 7 }); // A3 stays on the D string
    expect(placeOnString(40, staff, 3, new Set())).toEqual({ string: 1, fret: 0 }); // low E only on string 1
    expect(placeOnString(40, staff, null, new Set([1]))).toBeNull();
    expect(placeOnString(64, staff, null, new Set())).toEqual({ string: 6, fret: 0 }); // open high E
  });

  it('moves a note to a new pitch and keeps it playable', () => {
    const s = score(['0.3.4 0.2 0.1 3.1']); // G3 on the G string, sounding pitch
    const n = noteAt(s, at(0, 0))!;
    expect(pitchOf(n)).toBe(55);
    expect(setPitch(n, 57)).toBe(true);
    expect([n.string, n.fret]).toEqual([4, 2]);
    expect(setPitch(n, 30)).toBe(false); // below the low E
    expect(pitchOf(n)).toBe(57);
  });
});

describe('rhythm and structure', () => {
  it('reports bars that do not add up, per voice', () => {
    const s = score(['r.4 0.3.8 2.3 0.2 1.2 0.2 2.3', '0.3.1 2.3.8', '0.3.2 0.3.4'], ['0.6.1', '0.6.1', '0.6.1']);
    expect(barProblems(s, 0)).toEqual([
      { bar: 1, voice: 0, got: 4.5, expected: 4 },
      { bar: 2, voice: 0, got: 3, expected: 4 },
    ]);
  });

  it('deletes a note, then the rest it left', () => {
    const s = score(['0.3.1 2.3.8']);
    const r = deleteAt(s, at(0, 1));
    expect(r).toEqual(at(0, 1, -1));
    expect(beatAt(s, r)!.notes).toHaveLength(0);
    const r2 = deleteAt(s, r);
    expect(s.tracks[0].staves[0].bars[0].voices[0].beats).toHaveLength(1);
    expect(r2).toEqual(at(0, 0));
    const back = roundTrip(s).score;
    expect(barProblems(back, 0)).toEqual([]);
  });

  it('inserts a rest after the selection and fills it with a typed note', () => {
    const s = score(['0.3.2 0.3.2']);
    beatAt(s, at(0, 0))!.duration = alphaTab.model.Duration.Quarter;
    const r = insertRest(s, at(0, 0));
    expect(r).toEqual(at(0, 1, -1));
    expect(addNote(beatAt(s, r)!, 57)).not.toBeNull();
    toggleDot(beatAt(s, at(0, 2))!); // half → dotted half: 1 + 1 + 3 = 5 beats
    const back = roundTrip(s).score;
    const beats = back.tracks[0].staves[0].bars[0].voices[0].beats;
    expect(beats.map((b) => b.notes.map(pitchOf))).toEqual([[55], [57], [55]]);
    expect(barProblems(back, 0)).toEqual([{ bar: 0, voice: 0, got: 5, expected: 4 }]);
  });

  it('walks through a voice across bars', () => {
    const s = score(['0.3.2 r.2', '0.2.1'], ['0.6.1', '0.6.1']);
    expect(neighbour(s, at(0, 0), 1)).toEqual(at(0, 1, -1));
    expect(neighbour(s, at(0, 1, -1), 1)).toEqual(at(1, 0));
    expect(neighbour(s, at(1, 0), 1)).toBeNull();
    expect(neighbour(s, at(1, 0, 0, 1), -1)).toEqual(at(0, 0, 0, 1));
  });

  it('survives the trip through Guitar Pro with both voices', () => {
    const s = score(['0.3.2 0.2.2'], ['0.6.1']);
    setPitch(noteAt(s, at(0, 1))!, 62); // B3 → D4
    const back = roundTrip(s).score;
    const voices = back.tracks[0].staves[0].bars[0].voices;
    expect(voices[0].beats.map((b) => b.notes.map(pitchOf))).toEqual([[55], [62]]);
    expect(voices[1].beats.map((b) => b.notes.map(pitchOf))).toEqual([[40]]);
    expect(back.masterBars[0].keySignature).toBe(1);
  });
});

describe('note input', () => {
  it('fills a whole rest with a shorter note and keeps the rest of the bar as rests', () => {
    const s = score(['r.1']);
    const voice = s.tracks[0].staves[0].bars[0].voices[0];
    const r = typeNote(s, at(0, 0, -1), 55, alphaTab.model.Duration.Quarter);
    expect(r).toEqual(at(0, 0));
    expect(voice.beats.map((b) => [b.duration, b.notes.length])).toEqual([[4, 1], [2, 0], [4, 0]]);
    const back = roundTrip(s).score;
    expect(barProblems(back, 0)).toEqual([]);
  });

  it('a note longer than its rest uses up the rests after it', () => {
    const { Quarter, Half } = alphaTab.model.Duration;
    const write = (bar: string, d: alphaTab.model.Duration) => {
      const s = score([bar]);
      const voice = s.tracks[0].staves[0].bars[0].voices[0];
      expect(writeNote(voice, 0, false, 55, d)).toEqual(at(0, 0));
      return { beats: voice.beats.map((b) => [b.duration, b.notes.length]), problems: barProblems(roundTrip(s).score, 0) };
    };
    expect(write('r.8 r.8 r.4 r.2', Quarter)).toEqual({ beats: [[4, 1], [4, 0], [2, 0]], problems: [] });
    // Only part of the last rest is needed: the remainder stays a rest.
    expect(write('r.8 r.4 r.8 r.2', Quarter)).toEqual({ beats: [[4, 1], [8, 0], [8, 0], [2, 0]], problems: [] });
    expect(write('r.8 r.8 r.4 r.2', Half)).toEqual({ beats: [[2, 1], [2, 0]], problems: [] });
    // Notes are never overwritten: the bar gets too long and is marked.
    expect(write('r.8 0.3.8 r.4 r.2', Quarter)).toEqual({
      beats: [[4, 1], [8, 1], [4, 0], [2, 0]], problems: [{ bar: 0, voice: 0, got: 4.5, expected: 4 }],
    });
    // A tuplet stays whole.
    expect(write('r.4 r.8 {tu 3} r.8 {tu 3} r.8 {tu 3} r.2', Half).beats).toEqual([[2, 1], [8, 0], [8, 0], [8, 0], [2, 0]]);
  });

  it('typing after a note fills the next rest, else inserts', () => {
    const s = score(['0.3.4 r.4 r.2']);
    const r = typeNote(s, at(0, 0), 57, alphaTab.model.Duration.Quarter)!;
    expect(r).toEqual(at(0, 1));
    const r2 = typeNote(s, r, 59, alphaTab.model.Duration.Eighth)!;
    expect(r2).toEqual(at(0, 2));
    const r3 = typeNote(s, at(0, 0), 60, alphaTab.model.Duration.Quarter)!; // next is a note: insert
    expect(r3).toEqual(at(0, 1));
    const back = roundTrip(s).score;
    expect(back.tracks[0].staves[0].bars[0].voices[0].beats.map((b) => b.notes.map(pitchOf))).toEqual([[55], [60], [57], [59], [], []]);
    expect(barProblems(back, 0)).toEqual([{ bar: 0, voice: 0, got: 5, expected: 4 }]);
  });

  it('at the end of a full bar goes on in the next bar', () => {
    const s = roundTrip(score(['0.3.2 0.3.2', 'r.1'])).score;
    expect(needsNewBar(s, at(0, 1))).toBe(false);
    const r = typeNote(s, at(0, 1), 57, alphaTab.model.Duration.Quarter)!;
    expect(r).toEqual({ ...at(1, 0), note: 0 });
    const back = roundTrip(s).score;
    expect(barProblems(back, 0)).toEqual([]);
    expect(back.tracks[0].staves[0].bars[1].voices[0].beats.map((b) => b.notes.map(pitchOf))).toEqual([[57], [], []]);
  });

  it('at the end of the full last bar asks for a new bar', () => {
    const s = roundTrip(score(['r.1', '0.3.1'])).score;
    expect(needsNewBar(s, at(1, 0))).toBe(true);
    expect(needsNewBar(s, at(0, 0, -1))).toBe(false);
  });

  it('writes into an empty second voice', () => {
    const s = score(['0.3.1', '0.3.1'], ['0.6.1', '0.6.1']);
    const voice = s.tracks[0].staves[0].bars[1].voices[1];
    voice.beats = [new alphaTab.model.Beat()];
    voice.beats[0].isEmpty = true;
    expect(writeNote(voice, 0, false, 40, alphaTab.model.Duration.Whole)).toEqual(at(1, 0, 0, 1));
    expect(roundTrip(s).score.tracks[0].staves[0].bars[1].voices[1].beats[0].notes.map(pitchOf)).toEqual([40]);
  });

  it('finds the pitch of a staff position', () => {
    const s = score(['0.3.1']); // guitar: treble clef, written an octave up, G major
    const bar = s.tracks[0].staves[0].bars[0];
    expect(pitchAtStep(s, bar, 0)).toBe(77 + 1 - 12); // top line F5 → F♯5 in G major, sounds F♯4
    expect(pitchAtStep(s, bar, 4)).toBe(59); // middle line B4, sounds B3
    expect(pitchAtStep(s, bar, 10)).toBe(48); // C4 below the staff, sounds C3
    expect(pitchAtStep(s, bar, -1)).toBe(67); // G5 above the top line, sounds G4
  });

  it('lengths in ticks and rests that fill a gap', () => {
    expect(ticksOf(alphaTab.model.Duration.Quarter, 1)).toBe(1440);
    expect(restsFor(2880)).toEqual([2, 4]);
    expect(pitchBefore(score(['0.3.4 r.4 r.2']), at(0, 2, -1))).toBe(55);
  });
});

describe('tab positions', () => {
  it('places a note near the hand', () => {
    const staff = score(['0.3.1']).tracks[0].staves[0];
    expect(placeOnString(67, staff, null, new Set(), null)).toEqual({ string: 6, fret: 3 }); // G4: lowest fret
    expect(placeOnString(67, staff, null, new Set(), 8)).toEqual({ string: 5, fret: 8 }); // hand at the 8th fret
    expect(placeOnString(67, staff, 5, new Set(), 6)).toEqual({ string: 5, fret: 8 }); // in reach: string stays
    expect(placeOnString(67, staff, 4, new Set(), 3)).toEqual({ string: 6, fret: 3 }); // 12th fret is too far
    expect(placeOnString(64, staff, null, new Set(), 6)).toEqual({ string: 6, fret: 0 }); // the open string beats the 9th fret
  });

  it('knows where the hand is', () => {
    const s = score(['(7.3 8.2).4 0.1.4 5.3.2']);
    const beats = s.tracks[0].staves[0].bars[0].voices[0].beats;
    expect(handPosition(beats[0])).toBe(7.5);
    expect(handPosition(beats[1])).toBeCloseTo(6.67, 1); // only an open string: from the neighbours (7, 8, 5)
  });

  it('adds a chord note near the chord, not at the lowest fret', () => {
    const s = score(['(7.4 7.3).4']); // alphaTex counts strings from the highest: A3 and D4 at the 7th fret
    const beat = s.tracks[0].staves[0].bars[0].voices[0].beats[0];
    const n = addNote(beat, 67)!; // G4: B string, 8th fret (not the high E string's 3rd)
    expect([n.string, n.fret]).toEqual([5, 8]);
  });

  it('lists and switches the strings a note can be played on', () => {
    const s = score(['3.1.4']); // G4 on the high E string
    const note = s.tracks[0].staves[0].bars[0].voices[0].beats[0].notes[0];
    expect(stringChoices(note).map((c) => `${c.string}:${c.fret}`)).toEqual(['6:3', '5:8', '4:12', '3:17', '2:22']);
    expect(moveToString(note, 4)).toBe(true);
    expect([note.string, note.fret, pitchOf(note)]).toEqual([4, 12, 67]);
    expect(moveToString(note, 1)).toBe(false);
  });
});
