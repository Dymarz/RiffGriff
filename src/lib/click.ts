// Metronome clicks with Web Audio. Clicks are scheduled a little ahead on the audio clock, so the
// timing stays exact even when the main thread is busy (e.g. rendering a PDF page).
import { signal } from '@preact/signals';
import { beatSeconds, isAccent } from './metronome';

const LOOKAHEAD_S = 0.15; // schedule clicks this far ahead
const TICK_MS = 25; // how often the scheduler looks

export class Metronome {
  readonly running = signal(false);
  /** Beat within the bar that is sounding now (0-based), -1 when stopped. */
  readonly beat = signal(-1);
  /** Counts every sounding beat; changes on each click (used to restart the visual flash). */
  readonly pulse = signal(0);

  private ctx: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private count = 0;
  private visuals: ReturnType<typeof setTimeout>[] = [];

  constructor(
    private bpm: number,
    private beats: number,
  ) {}

  set(bpm: number, beats: number) {
    const barChanged = beats !== this.beats;
    this.bpm = bpm;
    this.beats = beats;
    if (barChanged) this.count = 0; // start the new bar pattern with an accent
  }

  start() {
    if (this.running.value) return;
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    this.count = 0;
    this.nextTime = this.ctx.currentTime + 0.05;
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

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    // After the scheduler was held up (background tab), skip missed clicks instead of a burst.
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      const n = this.count;
      this.click(this.nextTime, isAccent(n, this.beats));
      const delay = Math.max(0, (this.nextTime - ctx.currentTime) * 1000);
      const beat = this.beats > 1 ? n % this.beats : 0;
      const id = setTimeout(() => {
        this.visuals = this.visuals.filter((v) => v !== id);
        if (!this.running.value) return;
        this.beat.value = beat;
        this.pulse.value += 1;
      }, delay);
      this.visuals.push(id);
      this.nextTime += beatSeconds(this.bpm);
      this.count = n + 1;
    }
  }

  private click(at: number, accent: boolean) {
    scheduleClick(this.ctx!, this.ctx!.destination, at, accent);
  }
}

/** A short, woody click: a sine burst with a fast decay. The accent is higher and louder. */
function scheduleClick(ctx: AudioContext, dest: AudioNode, at: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = accent ? 1600 : 1000;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.9 : 0.55, at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  osc.connect(gain).connect(dest);
  osc.start(at);
  osc.stop(at + 0.06);
}

let shared: AudioContext | null = null;

/**
 * Plays `count` clicks `interval` seconds apart, starting now; the first of every `beats` is
 * accented. Keeps the beat going during the rest between loop repetitions. Returns a function
 * that silences the clicks not played yet.
 */
export function playClicks(count: number, interval: number, beats: number): () => void {
  shared ??= new AudioContext();
  const ctx = shared;
  void ctx.resume();
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const t0 = ctx.currentTime + 0.01;
  for (let n = 0; n < count; n++) scheduleClick(ctx, out, t0 + n * interval, isAccent(n, beats));
  return () => {
    out.gain.setValueAtTime(0, ctx.currentTime);
    setTimeout(() => out.disconnect(), 100);
  };
}
