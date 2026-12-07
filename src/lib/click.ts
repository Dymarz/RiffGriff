// Metronome clicks with Web Audio. Clicks are scheduled a little ahead on the audio clock, so the
// timing stays exact even when the main thread is busy (e.g. rendering a PDF page).
import { signal } from '@preact/signals';
import { type AccentLevel, type Click, type ClickSound, type MetronomeSettings, barClicks, clickLayout, isAccent } from './metronome';

const LOOKAHEAD_S = 0.15; // schedule clicks this far ahead
const TICK_MS = 25; // how often the scheduler looks

export class Metronome {
  readonly running = signal(false);
  /** Beat within the bar that is sounding now (0-based), -1 when stopped. */
  readonly beat = signal(-1);
  /** Level of that beat (for the visual accent). */
  readonly level = signal<AccentLevel>(2);
  /** Counts every sounding beat; changes on each click (used to restart the visual flash). */
  readonly pulse = signal(0);

  private ctx: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private visuals: ReturnType<typeof setTimeout>[] = [];
  private plan: { clicks: Click[]; seconds: number };
  /** Audio time of the current bar's start, and the index of the next click in it. */
  private barStart = 0;
  private pos = 0;

  constructor(private settings: MetronomeSettings) {
    this.plan = barClicks(settings);
  }

  /** New settings take effect right away: the tempo keeps the place in the bar, a new time signature starts a bar. */
  set(next: MetronomeSettings) {
    const prev = this.settings;
    this.settings = next;
    this.plan = barClicks(next);
    if (!this.running.value || !this.ctx) return;
    const nextTime = this.barStart + this.nextOffset; // when the next click was due
    if (clickLayout(prev) !== clickLayout(next)) {
      this.barStart = Math.max(nextTime, this.ctx.currentTime + 0.02);
      this.pos = 0;
      this.nextOffset = 0;
      return;
    }
    const { clicks, seconds } = this.plan;
    this.nextOffset = this.pos < clicks.length ? clicks[this.pos].at : seconds;
    this.barStart = nextTime - this.nextOffset;
  }

  /** Offset in the bar of click `pos`, so a change can find the spot again. */
  private nextOffset = 0;

  start() {
    if (this.running.value) return;
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    this.barStart = this.ctx.currentTime + 0.05;
    this.pos = 0;
    this.nextOffset = 0;
    this.running.value = true;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.visuals.forEach(clearTimeout);
    this.visuals = [];
    this.running.value = false;
    this.beat.value = -1;
  }

  toggle() {
    if (this.running.value) this.stop();
    else this.start();
  }

  destroy() {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
  }

  /** Plays an accented and a normal click of `sound` (to try a sound). */
  preview(sound: ClickSound) {
    this.ctx ??= new AudioContext();
    const ctx = this.ctx;
    void ctx.resume();
    const t0 = ctx.currentTime + 0.03;
    playSound(ctx, ctx.destination, t0, sound, 3, this.settings.volume);
    playSound(ctx, ctx.destination, t0 + 0.35, sound, 2, this.settings.volume);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const { clicks, seconds } = this.plan;
    // After the scheduler was held up (background tab), skip missed clicks instead of a burst.
    const next = () => this.barStart + clicks[this.pos].at;
    if (this.pos < clicks.length && next() < ctx.currentTime) {
      this.barStart = ctx.currentTime + 0.02;
      this.pos = 0;
    }
    for (;;) {
      if (this.pos >= clicks.length) {
        this.barStart += seconds;
        this.pos = 0;
      }
      const c = clicks[this.pos];
      const at = this.barStart + c.at;
      if (at >= ctx.currentTime + LOOKAHEAD_S) break;
      if (c.level !== 0) playSound(ctx, ctx.destination, at, this.settings.sound, c.level, this.settings.volume);
      if (c.level !== 'sub') this.showBeat(at, c.beat, c.level);
      this.pos += 1;
      this.nextOffset = this.pos < clicks.length ? clicks[this.pos].at : seconds;
    }
  }

  private showBeat(at: number, beat: number, level: AccentLevel) {
    const delay = Math.max(0, (at - this.ctx!.currentTime) * 1000);
    const id = setTimeout(() => {
      this.visuals = this.visuals.filter((v) => v !== id);
      if (!this.running.value) return;
      this.beat.value = beat;
      this.level.value = level;
      this.pulse.value += 1;
    }, delay);
    this.visuals.push(id);
  }
}

const GAIN: Record<AccentLevel | 'sub', number> = { 0: 0, sub: 0.22, 1: 0.4, 2: 0.65, 3: 1 };

/** One metronome click. Accented clicks are higher and louder; `volume` is 0–100. */
function playSound(ctx: AudioContext, dest: AudioNode, at: number, sound: ClickSound, level: AccentLevel | 'sub', volume: number) {
  const hi = level === 3;
  const out = ctx.createGain();
  out.gain.value = (volume / 100) * GAIN[level];
  out.connect(dest);
  const env = (g: GainNode, peak: number, decay: number) => {
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  };
  const tone = (type: OscillatorType, freq: number, decay: number, peak: number, to: AudioNode = out) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    env(g, peak, decay);
    o.connect(g).connect(to);
    o.start(at);
    o.stop(at + decay + 0.02);
  };
  const noise = (decay: number, peak: number, type: BiquadFilterType, freq: number, q = 1) => {
    const len = Math.ceil(ctx.sampleRate * decay);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    src.buffer = buf;
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    env(g, peak, decay);
    src.connect(filter).connect(g).connect(out);
    src.start(at);
  };
  switch (sound) {
    case 'click': // a short, woody sine burst
      tone('sine', hi ? 1600 : 1000, 0.05, 0.9);
      break;
    case 'wood':
      tone('sine', hi ? 1150 : 820, 0.07, 0.9);
      tone('triangle', hi ? 2400 : 1750, 0.02, 0.35);
      noise(0.015, 0.25, 'bandpass', hi ? 2300 : 1700, 5);
      break;
    case 'cowbell': {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = hi ? 1000 : 820;
      band.Q.value = 1.4;
      band.connect(out);
      tone('square', hi ? 650 : 540, 0.3, 0.45, band);
      tone('square', hi ? 965 : 800, 0.3, 0.45, band);
      break;
    }
    case 'rim':
      noise(0.045, 0.9, 'highpass', hi ? 2600 : 1900, 0.7);
      tone('triangle', hi ? 520 : 420, 0.03, 0.6);
      break;
    case 'beep':
      tone('square', hi ? 1320 : 880, 0.09, 0.3);
      break;
  }
  setTimeout(() => out.disconnect(), 1500 + Math.max(0, (at - ctx.currentTime) * 1000));
}

let shared: AudioContext | null = null;

/**
 * Plays `count` clicks `interval` seconds apart, starting now; the first of every `beats` is
 * accented (beats 0: none). Keeps the beat going during the rest between loop repetitions. Returns a
 * function that silences the clicks not played yet.
 */
export function playClicks(count: number, interval: number, beats: number, sound: ClickSound = 'click', volume = 100): () => void {
  shared ??= new AudioContext();
  const ctx = shared;
  void ctx.resume();
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const t0 = ctx.currentTime + 0.01;
  for (let n = 0; n < count; n++) playSound(ctx, out, t0 + n * interval, sound, isAccent(n, beats) ? 3 : 2, volume);
  return () => {
    out.gain.setValueAtTime(0, ctx.currentTime);
    setTimeout(() => out.disconnect(), 100);
  };
}
