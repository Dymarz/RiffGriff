// Thin wrapper around alphaTab: bar-based loops, tempo, track switching and
// observable state for the UI. Knows nothing about the library.
import * as alphaTab from '@coderline/alphatab';
import { signal } from '@preact/signals';
import { clampTempo } from './trainer';

export { TEMPO_MAX, TEMPO_MIN, TEMPO_STEP } from './trainer';

export type { BarRange } from './library';
import type { BarRange } from './library';

export class TabPlayer {
  readonly api: alphaTab.AlphaTabApi;

  readonly loading = signal(true);
  readonly ready = signal(false); // sound font + midi loaded
  readonly playing = signal(false);
  readonly error = signal<string | null>(null);
  readonly tracks = signal<string[]>([]);
  readonly trackIndex = signal(0);
  /** Short instrument description per track, e.g. "8-string guitar". */
  readonly trackKinds = signal<string[]>([]);
  readonly barCount = signal(0);
  readonly currentBar = signal(0);
  readonly baseBpm = signal(120);
  readonly tempo = signal(100);
  readonly loop = signal<BarRange | null>(null);
  readonly loopEnabled = signal(false);
  readonly metronome = signal(false);
  readonly countIn = signal(false);
  /** Increments each time a loop repetition finishes. */
  readonly loopCount = signal(0);
  /** Section markers of the score (Guitar Pro "sections"). */
  readonly markers = signal<{ bar: number; name: string }[]>([]);

  private dragAnchor: number | null = null;
  private dragged = false;
  private shiftDown = false;
  private midiReady = false;
  private readonly onPointerDown = (e: PointerEvent) => (this.shiftDown = e.shiftKey);

  constructor(
    private readonly container: HTMLElement,
    scrollElement: HTMLElement,
  ) {
    const base = document.baseURI;
    this.api = new alphaTab.AlphaTabApi(container, {
      core: {
        fontDirectory: new URL('font/', base).href,
        includeNoteBounds: false,
      },
      display: { layoutMode: alphaTab.LayoutMode.Page, scale: 1.0 },
      player: {
        playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
        soundFont: new URL('soundfont/sonivox.sf2', base).href,
        scrollElement,
        enableCursor: true,
        enableAnimatedBeatCursor: true,
        enableSeekToClick: true,
        // We implement bar-snapped selection ourselves.
        enablePlaybackRangeSelection: false,
        resetPlaybackRangeOnClick: false,
      },
    });
    container.addEventListener('pointerdown', this.onPointerDown, true);
    this.wireEvents();
  }

  private wireEvents() {
    const api = this.api;
    api.scoreLoaded.on((score) => {
      this.tracks.value = score.tracks.map((t, i) => t.name.trim() || `Track ${i + 1}`);
      this.trackKinds.value = score.tracks.map((t) => trackKind(t));
      this.barCount.value = score.masterBars.length;
      this.baseBpm.value = score.tempo;
      this.markers.value = score.masterBars
        .filter((mb) => mb.section)
        .map((mb) => ({ bar: mb.index, name: mb.section!.text || mb.section!.marker || `Bar ${mb.index + 1}` }));
      this.loading.value = false;
    });
    api.renderFinished.on(() => this.refreshHighlight());
    api.midiLoaded.on(() => {
      this.midiReady = true;
      this.applyLoopToPlayer(true); // resume at the start of a stored loop
    });
    api.playerReady.on(() => (this.ready.value = true));
    // With looping enabled, alphaTab fires `finished` at the end of every repetition.
    api.playerFinished.on(() => {
      if (api.isLooping) this.loopCount.value += 1;
    });
    api.playerStateChanged.on((e) => (this.playing.value = e.state === alphaTab.synth.PlayerState.Playing));
    api.playedBeatChanged.on((beat) => (this.currentBar.value = beat.voice.bar.index));
    api.error.on((e) => {
      console.error(e);
      this.error.value = e.message;
      this.loading.value = false;
    });

    api.beatMouseDown.on((beat) => {
      this.dragAnchor = beat.voice.bar.index;
      this.dragged = false;
    });
    api.beatMouseMove.on((beat) => {
      if (this.dragAnchor === null) return;
      const bar = beat.voice.bar.index;
      if (bar === this.dragAnchor && !this.dragged) return;
      this.dragged = true;
      this.highlight({ fromBar: Math.min(this.dragAnchor, bar), toBar: Math.max(this.dragAnchor, bar) });
    });
    api.beatMouseUp.on((beat) => {
      const anchor = this.dragAnchor;
      this.dragAnchor = null;
      if (anchor === null) return;
      const bar = beat ? beat.voice.bar.index : anchor;
      if (this.dragged) {
        this.setLoop({ fromBar: Math.min(anchor, bar), toBar: Math.max(anchor, bar) });
      } else if (this.shiftDown) {
        const cur = this.loop.value ?? { fromBar: this.currentBar.value, toBar: this.currentBar.value };
        this.setLoop({ fromBar: Math.min(cur.fromBar, bar), toBar: Math.max(cur.toBar, bar) });
      }
      // A plain click is a seek, which alphaTab already handled.
    });
  }

  /** Bytes of a Guitar Pro file. Initial settings are applied once the score is ready. */
  load(bytes: Uint8Array, initial?: { trackIndex?: number; tempoPercent?: number; loop?: BarRange | null }): void {
    this.loading.value = true;
    this.error.value = null;
    this.midiReady = false;
    const track = initial?.trackIndex ?? 0;
    this.trackIndex.value = track;
    this.setTempo(initial?.tempoPercent ?? 100);
    this.loop.value = initial?.loop ?? null;
    this.loopEnabled.value = !!initial?.loop;
    try {
      const ok = this.api.load(bytes, [track]);
      if (!ok) throw new Error('Unsupported file format');
    } catch (e) {
      // Fall back to the first track if the stored index no longer exists.
      if (track !== 0) return this.load(bytes, { ...initial, trackIndex: 0 });
      this.error.value = (e as Error).message;
      this.loading.value = false;
    }
  }

  setTrack(index: number) {
    const score = this.api.score;
    if (!score || !score.tracks[index]) return;
    this.trackIndex.value = index;
    this.api.renderTracks([score.tracks[index]]);
  }

  playPause() {
    if (this.ready.value) this.api.playPause();
  }

  stop() {
    this.api.stop();
  }

  setTempo(percent: number) {
    const p = clampTempo(percent);
    this.tempo.value = p;
    this.api.playbackSpeed = p / 100;
  }

  setMetronome(on: boolean) {
    this.metronome.value = on;
    this.api.metronomeVolume = on ? 1 : 0;
  }

  setCountIn(on: boolean) {
    this.countIn.value = on;
    this.api.countInVolume = on ? 1 : 0;
  }

  /** Sets a loop over whole bars and enables looping. */
  setLoop(range: BarRange) {
    const max = Math.max(0, this.barCount.value - 1);
    const fromBar = Math.min(Math.max(0, range.fromBar), max);
    const toBar = Math.min(Math.max(fromBar, range.toBar), max);
    this.loop.value = { fromBar, toBar };
    this.loopEnabled.value = true;
    this.applyLoopToPlayer(true);
  }

  setLoopEnabled(on: boolean) {
    if (on && !this.loop.value) return;
    this.loopEnabled.value = on;
    this.applyLoopToPlayer(on);
  }

  loopWholeSong() {
    this.setLoop({ fromBar: 0, toBar: this.barCount.value - 1 });
  }

  clearLoop() {
    this.loop.value = null;
    this.loopEnabled.value = false;
    this.applyLoopToPlayer(false);
  }

  destroy() {
    this.container.removeEventListener('pointerdown', this.onPointerDown, true);
    this.api.destroy();
  }

  // ------------------------------------------------------------ internals

  private applyLoopToPlayer(seekToStart: boolean) {
    const api = this.api;
    const range = this.loop.value;
    if (!this.midiReady || !api.score) return;
    if (!range || !this.loopEnabled.value) {
      api.playbackRange = null; // also clears the highlight
      api.isLooping = false;
      this.refreshHighlight(); // keep a disabled loop visible
      return;
    }
    const beats = this.beatsFor(range);
    if (beats && beats.start !== beats.end) {
      api.highlightPlaybackRange(beats.start, beats.end);
      if (seekToStart) {
        api.applyPlaybackRangeFromHighlight(); // also seeks to the range start
      } else {
        const keep = api.tickPosition;
        api.applyPlaybackRangeFromHighlight();
        api.tickPosition = keep;
      }
    } else {
      // A bar with a single beat cannot be highlighted; fall back to raw ticks.
      const from = api.score.masterBars[range.fromBar];
      const to = api.score.masterBars[range.toBar];
      const r = new alphaTab.synth.PlaybackRange();
      r.startTick = from.start;
      r.endTick = to.start + to.calculateDuration() - 50;
      api.playbackRange = r;
      if (seekToStart) api.tickPosition = r.startTick;
    }
    api.isLooping = true;
    if (seekToStart) this.currentBar.value = range.fromBar;
  }

  private refreshHighlight() {
    const range = this.loop.value;
    if (!range) return;
    const beats = this.beatsFor(range);
    if (beats) this.api.highlightPlaybackRange(beats.start, beats.end);
  }

  private highlight(range: BarRange) {
    const beats = this.beatsFor(range);
    if (beats) this.api.highlightPlaybackRange(beats.start, beats.end);
  }

  /** First beat of `fromBar` and last beat of `toBar` in the rendered track. */
  private beatsFor(range: BarRange): { start: alphaTab.model.Beat; end: alphaTab.model.Beat } | null {
    const track = this.api.tracks[0];
    const bars = track?.staves[0]?.bars;
    if (!bars) return null;
    const first = (i: number) => bars[i]?.voices.find((v) => v.beats.length)?.beats[0];
    const last = (i: number) => {
      const beats = bars[i]?.voices.find((v) => v.beats.length)?.beats;
      return beats?.[beats.length - 1];
    };
    const start = first(range.fromBar);
    const end = last(range.toBar);
    return start && end ? { start, end } : null;
  }
}

/** "8-string guitar", "5-string bass", "Drums", … from the track's tuning and MIDI program. */
export function trackKind(t: alphaTab.model.Track): string {
  const staff = t.staves[0];
  if (staff?.isPercussion) return 'Drums';
  const program = t.playbackInfo.program;
  const strings = staff?.tuning?.length ?? 0;
  const instrument = program >= 32 && program <= 39 ? 'bass' : program >= 24 && program <= 31 ? 'guitar' : '';
  if (strings && instrument) return `${strings}-string ${instrument}`;
  return instrument ? instrument[0].toUpperCase() + instrument.slice(1) : strings ? `${strings} strings` : '';
}
