import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import {
  addNote, barProblems, beatAt, deleteAt, insertRest, letterPitch, neighbour, noteAt, pitchName, pitchOf, placeOnString,
  roundTrip, scalePitchClasses, setPitch, stepPitch, toggleDot, type NoteRef,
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
