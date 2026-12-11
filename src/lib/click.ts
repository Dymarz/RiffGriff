// Metronome clicks with Web Audio. Clicks are scheduled a little ahead on the audio clock, so the
// timing stays exact even when the main thread is busy (e.g. rendering a PDF page). The sounds are the
// device's click kit (clickkit.ts) as WAV files; a synthesized click stands in until one is loaded.
import { signal } from '@preact/signals';
import { type Drum, type Hit, type HitLevel, type KitId, beatHits, clickKit, drumWavPath, kitDrums } from './clickkit';
import { type AccentLevel, type Click, type Meter, type MetronomeSettings, barClicks, clickLayout, isAccent, parseMeter } from './metronome';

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
  /** Sound to play instead of the device's (the own metronome's designer plays the pattern being built). */
  kit: KitId | null = null;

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
    loadKit(this.ctx, this.kit ?? clickKit.value);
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

  /** Plays a bar of `kit` (to try a sound), once its sounds are loaded. */
  preview(kit: KitId) {
    this.ctx ??= new AudioContext();
    const ctx = this.ctx;
    void ctx.resume();
    const meter = { n: 4, d: 4 } as const;
    void Promise.all(loadKit(ctx, kit)).then(() => {
      const t0 = ctx.currentTime + 0.03;
      ([3, 2, 2, 2] as const).forEach((level, beat) => {
        for (const h of beatHits({ beat, meter, level }, kit)) playHit(ctx, ctx.destination, t0 + (beat + h.at) * 0.4, h, level, this.settings.volume);
      });
    });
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
      if (c.level !== 0) {
        const kit = this.kit ?? clickKit.value;
        const meter = parseMeter(this.settings.meter) ?? { n: 4, d: 4 };
        // Own metronomes: steps between the beats come from their grid, spread over the beat.
        const beatLength = seconds / meter.n;
        for (const h of beatHits({ beat: c.beat, meter, level: c.level }, kit))
          playHit(ctx, ctx.destination, at + h.at * beatLength, h, c.level, this.settings.volume);
      }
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

/** Decoded drum sounds, shared by all contexts (an AudioBuffer plays in any of them). */
const buffers = new Map<Drum, AudioBuffer>();
const loading = new Map<Drum, Promise<void>>();

/** Starts fetching the sounds of a kit; the promises settle when each is ready (or failed). */
export function loadKit(ctx: BaseAudioContext, kit: KitId): Promise<void>[] {
  return kitDrums(kit).map((d) => loadDrum(ctx, d));
}


function loadDrum(ctx: BaseAudioContext, d: Drum): Promise<void> {
  let p = loading.get(d);
  if (!p) {
    p = fetch(new URL(drumWavPath(d), document.baseURI))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => void buffers.set(d, buf))
      .catch(() => void loading.delete(d)); // offline: the synthesized click, try again next time
    loading.set(d, p);
  }
  return p;
}

/** Level of the WAVs (they peak at about 0.4) next to the tab player's clicks. */
const SAMPLE_GAIN = 1.6;
const SYNTH_GAIN: Record<HitLevel, number> = { sub: 0.22, 1: 0.4, 2: 0.65, 3: 1 };

/** One metronome click (`level`: for the synthesized stand-in); `volume` is 0–100. */
function playHit(ctx: AudioContext, dest: AudioNode, at: number, hit: Hit, level: HitLevel, volume: number) {
  const buf = buffers.get(hit.drum);
  const out = ctx.createGain();
  out.connect(dest);
  if (buf) {
    // A synthesizer's velocity curve: the stroke's loudness goes with the square of the velocity.
    out.gain.value = (volume / 100) * SAMPLE_GAIN * (hit.velocity / 127) ** 2;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(out);
    src.start(at);
  } else {
    out.gain.value = (volume / 100) * SYNTH_GAIN[level];
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = level === 3 ? 1600 : 1000;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.9, at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.07);
  }
  setTimeout(() => out.disconnect(), 1000 * ((buf?.duration ?? 0.1) + 0.5) + Math.max(0, (at - ctx.currentTime) * 1000));
}

let shared: AudioContext | null = null;

/** Plays one drum now (to try a sound), once it is loaded. */
export function playDrum(hit: Hit, volume = 80) {
  shared ??= new AudioContext();
  const ctx = shared;
  void ctx.resume();
  void loadDrum(ctx, hit.drum).then(() => playHit(ctx, ctx.destination, ctx.currentTime + 0.01, hit, 2, volume));
}

/**
 * Plays `count` clicks `interval` seconds apart, starting now; the first of every `beats` is
 * accented (beats 0: none). Keeps the beat going during the rest between loop repetitions. Returns a
 * function that silences the clicks not played yet.
 */
export function playClicks(count: number, interval: number, beats: number, kit: KitId = clickKit.value, volume = 100, meter: Meter = { n: Math.max(1, beats), d: 4 }): () => void {
  shared ??= new AudioContext();
  const ctx = shared;
  void ctx.resume();
  loadKit(ctx, kit); // the first rest may still click synthesized
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const t0 = ctx.currentTime + 0.01;
  for (let n = 0; n < count; n++) {
    const level = isAccent(n, beats) ? 3 : 2;
    for (const h of beatHits({ beat: n % meter.n, meter, level }, kit)) playHit(ctx, out, t0 + (n + h.at) * interval, h, level, volume);
  }
  return () => {
    out.gain.setValueAtTime(0, ctx.currentTime);
    setTimeout(() => out.disconnect(), 100);
  };
}
