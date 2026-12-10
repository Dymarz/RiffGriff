// Renders a demo song to a WAV with alphaTab's synthesizer and the app's soundfont, for the promo videos.
//   node scripts/promo/render_audio.mjs <song.gp> <out.wav> [startBar=1] [seconds=30]
// Prints JSON with the length of the start bar (s), which capture.py's `bar2` needs to line up the music.
import * as at from '@coderline/alphatab';
import fs from 'node:fs';
import path from 'node:path';

const [, , inFile, outFile, startBar = '1', secs = '30'] = process.argv;
const root = path.resolve(import.meta.dirname, '../..');
const settings = new at.Settings();
const score = at.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(fs.readFileSync(inFile)), settings);
const midi = new at.midi.MidiFile();
const gen = new at.midi.MidiFileGenerator(score, settings, new at.midi.AlphaSynthMidiFileHandler(midi));
gen.generate();

// Seconds from bar 1 to the start bar (no repeats before it in the demo songs), and the start bar's length.
const bar = score.masterBars[+startBar - 1];
let bpm = score.tempo;
let skip = 0;
let barSeconds = 0;
for (const mb of score.masterBars.slice(0, bar.index + 1)) {
  for (const a of mb.tempoAutomations) bpm = a.value;
  barSeconds = (mb.calculateDuration() / 960) * (60 / bpm);
  if (mb !== bar) skip += barSeconds;
}

const noop = { on() {} };
const output = { sampleRate: 44100, ready: noop, samplesPlayed: noop, sampleRequest: noop,
  activate() {}, open() {}, play() {}, pause() {}, addSamples() {}, resetSamples() {}, destroy() {},
  enumerateOutputDevices: async () => [], setOutputDevice: async () => {}, getOutputDevice: async () => null };
const synth = new at.synth.AlphaSynth(output, 500);
const opts = new at.synth.AudioExportOptions();
opts.soundFonts = [new Uint8Array(fs.readFileSync(path.join(root, 'public/soundfont/sonivox.sf2')))];
opts.sampleRate = 44100;
opts.masterVolume = 0.6; // full volume clips on chords
opts.trackVolume = new Map();
opts.trackTranspositionPitches = new Map();
for (const t of score.tracks)
  for (const c of [t.playbackInfo.primaryChannel, t.playbackInfo.secondaryChannel]) {
    opts.trackVolume.set(c, 1);
    opts.trackTranspositionPitches.set(c, 0);
  }

const ex = synth.exportAudio(opts, midi, [], new Map());
// A playbackRange in the options renders silence (alphaTab 1.9), so render from bar 1 and drop the lead-in.
const chunks = [];
let total = 0;
const want = Math.round((skip + +secs) * 44100) * 2;
while (total < want) {
  const c = ex.render(500);
  if (!c || !c.samples.length) break;
  chunks.push(c.samples);
  total += c.samples.length;
}
const all = new Float32Array(total);
let at0 = 0;
for (const c of chunks) { all.set(c, at0); at0 += c.length; }
const kept = all.subarray(Math.round(skip * 44100) * 2);
total = kept.length;
const pcm = Buffer.alloc(total * 2);
let o = 0;
for (const v of kept) { pcm.writeInt16LE((Math.max(-1, Math.min(1, v)) * 32767) | 0, o); o += 2; }
const h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 4, 28);
h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(outFile, Buffer.concat([h, pcm]));
console.log(JSON.stringify({ bpm, barSeconds, skipped: skip, seconds: total / 88200 }));
