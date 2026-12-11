// Renders every metronome drum of public/sounds/clicks.sf2 (click_pack.py) as a short mono WAV in
// public/sounds/clicks/<id>.wav, with alphaTab's synthesizer, so the sheet music metronome (Web Audio)
// sounds like the tab player's clicks. Usage: node scripts/soundfont/click_wavs.mjs
import * as alphaTab from '@coderline/alphatab';
import fs from 'node:fs';

const PALETTE = JSON.parse(fs.readFileSync(new URL('./click_palette.json', import.meta.url), 'utf8'));
const CLICK_BANK = 99;
const RATE = 44100;
const pack = new Uint8Array(fs.readFileSync('public/sounds/clicks.sf2'));
fs.mkdirSync('public/sounds/clicks', { recursive: true });

const { MidiFile, MidiTrack, NoteOnEvent, NoteOffEvent, TempoChangeEvent, TimeSignatureEvent, ControlChangeEvent, ControllerType, ProgramChangeEvent } = alphaTab.midi;
const stub = () => ({ on() {}, off() {}, trigger() {} });
const output = { sampleRate: RATE, open() {}, play() {}, destroy() {}, pause() {}, addSamples() {}, resetSamples() {}, activate() {}, ready: stub(), samplesPlayed: stub(), sampleRequest: stub(), enumerateOutputDevices: async () => [], setOutputDevice: async () => {}, getOutputDevice: async () => null };

for (const [id, key] of Object.entries(PALETTE)) {
  const midi = new MidiFile();
  const tr = new MidiTrack();
  tr.addEvent(new TimeSignatureEvent(0, 0, 4, 2, 24, 8));
  tr.addEvent(new TempoChangeEvent(0, 500000));
  tr.addEvent(new ControlChangeEvent(0, 0, 0, ControllerType.BankSelectCoarse, CLICK_BANK));
  tr.addEvent(new ProgramChangeEvent(0, 0, 0, 0));
  tr.addEvent(new ControlChangeEvent(0, 0, 0, ControllerType.VolumeCoarse, 127));
  tr.addEvent(new ControlChangeEvent(0, 0, 0, ControllerType.ExpressionControllerCoarse, 127)); // without it the export is NaN
  tr.addEvent(new ControlChangeEvent(0, 0, 0, ControllerType.PanCoarse, 64));
  tr.addEvent(new NoteOnEvent(0, 0, 0, key, 127));
  tr.addEvent(new NoteOffEvent(0, 240, 0, key, 0));
  tr.addEvent(new NoteOffEvent(0, 2880, 0, 0, 0)); // 1.5 s
  midi.tracks.push(tr);
  const opts = new alphaTab.synth.AudioExportOptions();
  opts.soundFonts = [pack];
  opts.sampleRate = RATE;
  const exp = new alphaTab.synth.AlphaSynth(output, 500).exportAudio(opts, midi, [], new Map());
  const parts = [];
  for (let c = exp.render(500); c; c = exp.render(500)) parts.push(c.samples);
  const stereo = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) (stereo.set(p, o), (o += p.length));
  const mono = new Float32Array(stereo.length / 2);
  for (let i = 0; i < mono.length; i++) mono[i] = (stereo[2 * i] + stereo[2 * i + 1]) / 2;
  const peak = mono.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (!(peak > 0.001)) throw new Error(`${id}: silent (peak ${peak})`);
  // Up to where it falls below -60 dB of its peak, with a short fade.
  let end = mono.length;
  while (end > 0 && Math.abs(mono[end - 1]) < peak / 1000) end--;
  end = Math.min(mono.length, end + 64);
  const fade = Math.min(end, Math.round(RATE * 0.005));
  for (let i = 0; i < fade; i++) mono[end - fade + i] *= 1 - i / fade;
  const buf = Buffer.alloc(44 + end * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + end * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(end * 2, 40);
  for (let i = 0; i < end; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(mono[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(`public/sounds/clicks/${id}.wav`, buf);
  console.log(`${id.padEnd(11)} key ${key}  ${(end / RATE).toFixed(2)} s  peak ${peak.toFixed(2)}`);
}
