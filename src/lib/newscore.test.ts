import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { barProblems, importScore, middlePitch, roundTrip, typeNote, refOfBeat } from './edit';
import {
  buildScore, changesAt, defaultSetup, removeChange, tempoAt, fileTitle, foldersOf, newFilePath, newScoreFile, parseSetup, retune, sameSetup, setInstrument,
  setKey, setMeter, setTempo, setupOf, tuningPreset, TUNINGS,
} from './newscore';

const bars = (s: alphaTab.model.Score) => s.tracks[0].staves[0].bars;

describe('new score', () => {
  it('writes an empty guitar piece that reads back with its settings', () => {
    const setup = { ...defaultSetup('guitar'), meter: [3, 4] as [number, number], tempo: 90, key: 1, capo: 2 };
    const s = importScore(newScoreFile(setup, 'Étude', 'Me'));
    expect(s.title).toBe('Étude');
    expect(s.artist).toBe('Me');
    expect(s.masterBars).toHaveLength(8);
    expect(setupOf(s, 0)).toEqual(setup);
    expect(s.tracks[0].playbackInfo.program).toBe(25);
    expect(bars(s)[0].clef).toBe(alphaTab.model.Clef.G2);
    expect(s.tracks[0].staves[0].showTablature).toBe(true);
    expect(s.tracks[0].staves[0].showStandardNotation).toBe(true);
    expect(barProblems(s, 0)).toEqual([]);
    // 3/4 = a half and a quarter rest
    expect(bars(s)[0].voices[0].beats.map((b) => b.duration)).toEqual([2, 4]);
  });

  it('writes a bass piece in bass clef with four strings', () => {
    const s = importScore(newScoreFile(defaultSetup('bass'), 'Groove'));
    expect(setupOf(s, 0).instrument).toBe('bass');
    expect(s.tracks[0].staves[0].tuning).toEqual([43, 38, 33, 28]);
    expect(bars(s)[0].clef).toBe(alphaTab.model.Clef.F4);
    expect(s.tracks[0].staves[0].displayTranspositionPitch).toBe(-12);
    // typed notes start around the middle of the bass clef (D3 written, D2 sounding), not up at the treble's B
    expect(middlePitch(s.tracks[0].staves[0])).toBe(38);
    expect(middlePitch(importScore(newScoreFile(defaultSetup('guitar'), 'x')).tracks[0].staves[0])).toBe(59);
  });

  it('fills 6/8 bars with two dotted quarter rests', () => {
    const s = roundTrip(buildScore({ ...defaultSetup('guitar'), meter: [6, 8] }, 'x')).score;
    expect(barProblems(s, 0)).toEqual([]);
    expect(bars(s)[0].voices[0].beats.map((b) => [b.duration, b.dots])).toEqual([[4, 1], [4, 1]]);
  });
});

describe('file names', () => {
  it('keeps titles readable but safe', () => {
    expect(fileTitle('  AC/DC: Back?  ')).toBe('AC-DC- Back-');
    expect(fileTitle('...')).toBe('');
  });
  it('picks a free name in the folder, ignoring case', () => {
    const taken = ['Classical/Étude.gp', 'classical/étude 2.gp'];
    expect(newFilePath('Étude', 'Classical', taken, 'New piece')).toBe('Classical/Étude 3.gp');
    expect(newFilePath('', '', taken, 'New piece')).toBe('New piece.gp');
  });
  it('lists folders with their parents', () => {
    expect(foldersOf(['a.gp', 'Folk/x.gp', 'Classical/Bach/y.gp', 'Photos/Song/'])).toEqual(['', 'Classical', 'Classical/Bach', 'Folk', 'Photos']);
  });
});

describe('remembered setup', () => {
  it('reads a stored setup and refuses nonsense', () => {
    const s = defaultSetup('bass');
    expect(sameSetup(parseSetup(JSON.parse(JSON.stringify(s)))!, s)).toBe(true);
    expect(parseSetup({ ...s, instrument: 'banjo' })).toBeNull();
    expect(parseSetup({ ...s, meter: [4, 3] })).toBeNull();
    expect(parseSetup({ ...s, tempo: 9999 })!.tempo).toBe(300);
  });
});

describe('changes from bar 1', () => {
  const piece = () => roundTrip(buildScore(defaultSetup('guitar'), 'x')).score;

  it('sets the tempo', () => {
    const s = piece();
    setTempo(s, 72);
    expect(setupOf(roundTrip(s).score, 0).tempo).toBe(72);
  });

  it('changes the time signature up to the first change and refills empty bars', () => {
    const s = piece();
    s.masterBars[5].timeSignatureNumerator = 2; // a change inside the piece
    const sel = refOfBeat(bars(s)[1].voices[0].beats[0], -1);
    typeNote(s, sel, 60, 4); // bar 2 gets a note
    const r = roundTrip(s).score;
    setMeter(r, 3, 4);
    const t = roundTrip(r).score;
    expect(t.masterBars.map((m) => m.timeSignatureNumerator)).toEqual([3, 3, 3, 3, 3, 2, 4, 4]);
    // bar 2 kept its notes and no longer adds up; the empty bars do
    expect(barProblems(t, 0).map((p) => p.bar)).toEqual([1]);
  });

  it('changes the key up to the first change', () => {
    const s = piece();
    bars(s)[3].keySignature = 2 as alphaTab.model.KeySignature;
    setKey(s, -3);
    expect(bars(roundTrip(s).score).map((b) => b.keySignature)).toEqual([-3, -3, -3, 2, 0, 0, 0, 0]);
  });

  it('retunes keeping the pitch of every note', () => {
    const s = piece();
    typeNote(s, refOfBeat(bars(s)[0].voices[0].beats[0], -1), 40, 4); // low E
    const r = roundTrip(s).score;
    const dropD = TUNINGS.find((t) => t.id === 'dropD')!.pitches;
    expect(retune(r, 0, dropD)).toBe(0);
    const n = bars(roundTrip(r).score)[0].voices[0].beats[0].notes[0];
    expect([n.string, n.fret]).toEqual([1, 2]);
    expect(tuningPreset(roundTrip(r).score.tracks[0].staves[0].tuning)?.id).toBe('dropD');
  });

  it('refuses a tuning that loses notes', () => {
    const s = piece();
    typeNote(s, refOfBeat(bars(s)[0].voices[0].beats[0], -1), 40, 4);
    const r = roundTrip(s).score;
    expect(setInstrument(r, 0, 'bass', [43, 38, 33, 28].map((p) => p + 20))).toBe(1);
  });

  it('keeps notes on their string when strings are added', () => {
    const s = roundTrip(buildScore(defaultSetup('bass'), 'x')).score;
    typeNote(s, refOfBeat(bars(s)[0].voices[0].beats[0], -1), 40, 4); // E2
    const r = roundTrip(s).score;
    const before = bars(r)[0].voices[0].beats[0].notes[0];
    const open = r.tracks[0].staves[0].tuning[4 - before.string];
    expect(retune(r, 0, TUNINGS.find((t) => t.id === 'bass5')!.pitches)).toBe(0);
    const after = bars(roundTrip(r).score)[0].voices[0].beats[0].notes[0];
    expect(after.fret).toBe(before.fret);
    expect(roundTrip(r).score.tracks[0].staves[0].tuning[5 - after.string]).toBe(open);
  });

  it('turns a guitar track into a bass', () => {
    const s = piece();
    expect(setInstrument(s, 0, 'bass')).toBe(0);
    const r = roundTrip(s).score;
    expect(setupOf(r, 0).instrument).toBe('bass');
    expect(r.tracks[0].name).toBe('Bass');
    expect(bars(r)[0].clef).toBe(alphaTab.model.Clef.F4);
    expect(r.tracks[0].staves[0].tuning).toHaveLength(4);
  });
});

describe('changes inside the piece', () => {
  const piece = () => roundTrip(buildScore(defaultSetup('guitar'), 'x')).score;
  const meters = (s: alphaTab.model.Score) => s.masterBars.map((m) => `${m.timeSignatureNumerator}/${m.timeSignatureDenominator}`);

  it('changes the time signature from a bar up to the next change, and back', () => {
    const s = piece();
    setMeter(s, 3, 4, 2);
    let r = roundTrip(s).score;
    expect(meters(r)).toEqual(['4/4', '4/4', '3/4', '3/4', '3/4', '3/4', '3/4', '3/4']);
    setMeter(r, 6, 8, 5);
    r = roundTrip(r).score;
    expect(meters(r)).toEqual(['4/4', '4/4', '3/4', '3/4', '3/4', '6/8', '6/8', '6/8']);
    expect(barProblems(r, 0)).toEqual([]);
    expect(changesAt(r, 5)).toEqual({ meter: true, key: false, tempo: false });
    removeChange(r, 2, 'meter');
    r = roundTrip(r).score;
    expect(meters(r)).toEqual(['4/4', '4/4', '4/4', '4/4', '4/4', '6/8', '6/8', '6/8']);
  });

  it('sets and removes a tempo change', () => {
    const s = piece();
    setTempo(s, 140, 4);
    let r = roundTrip(s).score;
    expect([tempoAt(r, 3), tempoAt(r, 4), tempoAt(r, 7)]).toEqual([100, 140, 140]);
    expect(changesAt(r, 4).tempo).toBe(true);
    setTempo(r, 100, 4); // the tempo before: no change any more
    r = roundTrip(r).score;
    expect(changesAt(r, 4).tempo).toBe(false);
    setTempo(r, 80, 6);
    removeChange(r, 6, 'tempo');
    expect(tempoAt(roundTrip(r).score, 7)).toBe(100);
  });

  it('changes the key from a bar on and takes it back', () => {
    const s = piece();
    setKey(s, 2, 3);
    let r = roundTrip(s).score;
    expect(bars(r).map((b) => b.keySignature)).toEqual([0, 0, 0, 2, 2, 2, 2, 2]);
    expect(changesAt(r, 3).key).toBe(true);
    removeChange(r, 3, 'key');
    r = roundTrip(r).score;
    expect(bars(r).map((b) => b.keySignature)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
});
