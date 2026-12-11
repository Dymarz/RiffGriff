// Thin wrapper around alphaTab: bar-based loops, tempo, track switching and
// observable state for the UI. Knows nothing about the library.
import * as alphaTab from '@coderline/alphatab';
import { computed, effect, signal } from '@preact/signals';
import { type GuitarSound, type LoopGap, type TrackMix, capoShift, guitarProgram, isGuitarProgram, normalizeMix, restMs, tempoAtBar } from './mix';
import { playClicks } from './click';
import { type TabClickSettings, beatsPerBar, clickChannel, clickNotes, clickProgram, denominatorOf, loadTabClick, saveTabClick } from './tabclick';
import { CLICKS_PATH, clickKit, isPreset, ownKits } from './clickkit';
import { clampTempo } from './trainer';
import { packPath, packsNeeded } from './guitarpacks';
import { loadTones, tunePack } from './guitartone';
import { type NotationView, loadNotationView, staffVisibility } from './notationView';
import { t } from './i18n';

export { TEMPO_MAX, TEMPO_MIN, TEMPO_STEP } from './trainer';

export type { BarRange } from './library';
import type { BarRange } from './library';

export class TabPlayer {
  readonly api: alphaTab.AlphaTabApi;

  readonly loading = signal(true);
  /** Size of the notation (alphaTab's display scale). */
  readonly scale = signal(1);
  /** Notation and tab, or only one of them (stringed tracks). */
  readonly notationView = signal<NotationView>(loadNotationView());
  /** The file has a stringed staff, so notation and tab can be switched. */
  readonly hasStrings = signal(false);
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
  /** Sound, accents and volume of the metronome clicks (per device). */
  readonly clickSettings = signal<TabClickSettings>(loadTabClick());
  /** Increments each time a loop repetition finishes. */
  readonly loopCount = signal(0);
  /** Bars of silence between two loop repetitions. */
  readonly loopGap = signal<LoopGap>(0);
  /** True during the rest between two loop repetitions. */
  readonly resting = signal(false);
  /** Playing or resting between repetitions: the player is "on". */
  readonly active = computed(() => this.playing.value || this.resting.value);
  /** Mute and solo per track (indices of the score's tracks). */
  readonly mix = signal<TrackMix>({ mute: [], solo: [] });
  /** All tracks silent while the player runs on (cursor, metronome and count-in stay). */
  readonly musicMuted = signal(false);
  /** Capo fret written in the file (highest of the fretted tracks), 0 = none. */
  readonly capo = signal(0);
  /** The file has a pitched (non-drum) track, so a capo can move its sound. */
  readonly hasPitched = signal(false);
  /** Capo fret to sound like; null = as written. Only the sound changes, not the notation. */
  readonly playCapo = signal<number | null>(null);
  /** Guitar sound for playback; 'tab' = the instruments of the file. */
  readonly guitarSound = signal<GuitarSound>('tab');
  /** The file has at least one guitar track (the guitar sound choice applies). */
  readonly hasGuitar = signal(false);
  /** Section markers of the score (Guitar Pro "sections"). */
  readonly markers = signal<{ bar: number; name: string }[]>([]);

  /** Programs as written in the file: per track, and per instrument automation. */
  private originalPrograms = new Map<alphaTab.model.Track | alphaTab.model.Automation, number>();
  /** Tick to return to after the MIDI was regenerated for a new guitar sound. */
  private resumeTick: number | null = null;
  private resumePlaying = false;
  /** MIDI channel of our metronome clicks in the current MIDI (null = none written). */
  private clickCh: number | null = null;
  /** Play a short sample of the clicks once the MIDI with the new sound is loaded. */
  private previewPending = false;
  /** While a click preview sounds (alphaTab's one-time MIDI), play() is ignored by the synthesizer. */
  private previewUntil = 0;
  private dragAnchor: number | null = null;
  private dragged = false;
  private shiftDown = false;
  private midiReady = false;
  private restTimer: ReturnType<typeof setTimeout> | null = null;
  private stopRestClicks: (() => void) | null = null;
  private readonly onPointerDown = (e: PointerEvent) => (this.shiftDown = e.shiftKey);
  /** Guitar packs asked for in this player (loaded or on their way), see guitarpacks.ts. */
  private packsRequested = new Set<number>();
  /** Fetched packs waiting for a pause: appending a SoundFont pauses the synthesizer. */
  private packsWaiting: { program: number; bytes: Uint8Array }[] = [];
  /** The metronome's SoundFont (clickkit.ts): asked for, and appended to the synthesizer. */
  private clicksRequested = false;
  private clicksLoaded = false;
  private destroyed = false;
  private readonly stopPackEffect = effect(() => {
    if (!this.active.value && this.ready.value) this.appendPacks();
  });
  /** A new metronome sound (chosen here or in the sheet music metronome): written into the MIDI. */
  private kitSeen: unknown[] = [clickKit.peek(), ownKits.peek()];
  private readonly stopKitEffect = effect(() => {
    const kit = clickKit.value;
    const own = isPreset(kit) ? null : ownKits.value; // own metronomes matter only while one is chosen
    if (kit === this.kitSeen[0] && (!own || own === this.kitSeen[1])) return;
    this.kitSeen = [kit, own ?? ownKits.peek()];
    this.previewPending = !this.active.peek() && this.midiReady && this.kitPreview;
    this.kitPreview = false;
    this.reloadMidi();
  });
  /** Set before a sound is chosen in this player's menu: play a bar of it once the MIDI is rewritten. */
  kitPreview = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly scrollElement: HTMLElement,
    scale = 1,
  ) {
    this.scale.value = scale;
    const base = document.baseURI;
    this.api = new alphaTab.AlphaTabApi(container, {
      core: {
        fontDirectory: new URL('font/', base).href,
        includeNoteBounds: false,
      },
      display: { layoutMode: alphaTab.LayoutMode.Page, scale },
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
      this.tracks.value = score.tracks.map((tr, i) => tr.name.trim() || t().player.track(i + 1));
      this.trackKinds.value = score.tracks.map((t) => trackKind(t));
      this.barCount.value = score.masterBars.length;
      this.baseBpm.value = score.tempo;
      this.markers.value = score.masterBars
        .filter((mb) => mb.section)
        .map((mb) => ({ bar: mb.index, name: mb.section!.text || mb.section!.marker || t().loop.bar(mb.index + 1) }));
      this.capo.value = Math.max(0, ...score.tracks.filter((tr) => !tr.staves[0]?.isPercussion).flatMap((tr) => tr.staves.map((s) => s.capo)));
      this.hasPitched.value = score.tracks.some((tr) => !tr.staves[0]?.isPercussion);
      this.originalPrograms = new Map();
      for (const tr of score.tracks) {
        this.originalPrograms.set(tr, tr.playbackInfo.program);
        for (const a of instrumentAutomations(tr)) this.originalPrograms.set(a, a.value);
      }
      this.hasGuitar.value = score.tracks.some((tr) => !tr.staves[0]?.isPercussion && isGuitarProgram(tr.playbackInfo.program));
      this.setPrograms();
      this.hasStrings.value = score.tracks.some((tr) => tr.staves.some(isStringStaff));
      this.applyNotationView(score);
      this.loading.value = false;
      this.applyMix();
      this.applyCapo();
    });
    api.renderFinished.on(() => this.refreshHighlight());
    // Before alphaTab hands the MIDI to the synthesizer: add our metronome clicks.
    api.midiLoad.on((midi) => this.addClicks(midi));
    api.midiLoaded.on(() => {
      this.midiReady = true;
      void this.requestPacks();
      this.applyCapo();
      this.applyClicks();
      if (this.previewPending) {
        this.previewPending = false;
        if (!this.resumePlaying) this.previewClicks();
      }
      const resume = this.resumeTick;
      this.resumeTick = null;
      if (resume !== null) {
        // New guitar sound or clicks: same loop, same spot.
        this.applyLoopToPlayer(false);
        this.api.tickPosition = resume;
        if (this.resumePlaying) this.api.play();
        this.resumePlaying = false;
        return;
      }
      this.applyLoopToPlayer(true); // resume at the start of a stored loop
    });
    api.playerReady.on(() => {
      this.ready.value = true;
      this.applyMix(); // also after a guitar pack was appended
      this.applyCapo();
    });
    // With looping enabled, alphaTab fires `finished` at the end of every repetition.
    // With a rest between repetitions we loop ourselves: alphaTab stops at the range end
    // (and seeks back to its start), we wait, then play again.
    api.playerFinished.on(() => {
      if (api.isLooping) this.loopCount.value += 1;
      else if (this.gapActive()) {
        this.loopCount.value += 1;
        this.startRest();
      }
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
      if (!ok) throw new Error(t().player.unsupported);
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
    if (!this.ready.value) return;
    if (this.resting.value) return this.cancelRest(); // pausing during the rest
    if (performance.now() < this.previewUntil) {
      // End the preview, then play: the worker handles both in order.
      this.previewUntil = 0;
      this.api.pause();
      this.api.play();
      return;
    }
    this.api.playPause();
  }

  stop() {
    this.cancelRest();
    this.api.stop();
  }

  setLoopGap(bars: LoopGap) {
    this.loopGap.value = bars;
    if (!bars) this.cancelRest();
    this.applyLoopToPlayer(false);
  }

  setMix(mix: TrackMix) {
    this.mix.value = mix;
    this.applyMix();
  }

  /** Silences the music without changing the mix; the metronome stays as it is. */
  setMusicMuted(on: boolean) {
    this.musicMuted.value = on;
    this.applyMix();
  }

  /** Sound as if the capo were on `fret` (null = as written). */
  setPlayCapo(fret: number | null) {
    this.playCapo.value = fret;
    this.applyCapo();
  }

  /** Plays guitar tracks with another instrument; regenerates the MIDI, keeps the position. */
  setGuitarSound(sound: GuitarSound) {
    if (sound === this.guitarSound.value) return;
    this.guitarSound.value = sound;
    if (!this.api.score) return; // applied when the score loads
    this.setPrograms();
    this.reloadMidi();
  }

  /** Regenerates the MIDI (new instruments or clicks); keeps position, loop and playback. */
  private reloadMidi() {
    if (!this.api.score || !this.midiReady) return;
    const wasPlaying = this.playing.value;
    if (wasPlaying) this.api.pause();
    this.resumeTick = this.api.tickPosition;
    this.midiReady = false;
    this.resumePlaying = wasPlaying;
    this.api.loadMidiForScore();
  }

  /** Changes the size of the notation and renders the score again. */
  setScale(scale: number) {
    if (scale === this.scale.peek()) return;
    this.scale.value = scale;
    this.api.settings.display.scale = scale;
    this.api.updateSettings();
    if (this.api.score) this.api.render();
  }

  /** Shows notation and tab, or only one of them, and renders the score again. */
  setNotationView(view: NotationView) {
    if (view === this.notationView.peek()) return;
    this.notationView.value = view;
    const score = this.api.score;
    if (!score) return;
    this.applyNotationView(score);
    this.api.render();
  }

  private applyNotationView(score: alphaTab.model.Score) {
    const { standard, tab } = staffVisibility(this.notationView.peek());
    for (const tr of score.tracks)
      for (const staff of tr.staves) {
        if (!isStringStaff(staff)) continue;
        staff.showStandardNotation = standard;
        staff.showTablature = tab;
      }
  }

  setTempo(percent: number) {
    const p = clampTempo(percent);
    this.tempo.value = p;
    this.api.playbackSpeed = p / 100;
  }

  setMetronome(on: boolean) {
    this.metronome.value = on;
    this.applyClicks();
  }

  /**
   * New click accents or volume; stored on this device. With `preview`, a stopped player plays
   * one bar of clicks so the new sound can be heard.
   */
  setClickSettings(next: TabClickSettings, preview = false) {
    const prev = this.clickSettings.value;
    this.clickSettings.value = next;
    saveTabClick(next);
    // Accents are written into the MIDI; the volume is the channel's.
    if (next.accent !== prev.accent) {
      this.previewPending = preview && !this.active.value && this.midiReady;
      this.reloadMidi();
    } else {
      this.applyClicks();
      if (preview && !this.active.value) this.previewClicks();
    }
  }

  /** One 4/4 bar of clicks at 120 BPM with the current settings (player stopped). */
  private previewClicks() {
    const player = this.api.player;
    if (!player || this.clickCh === null || this.active.value) return;
    const { MidiFile, MidiTrack, ProgramChangeEvent, ControlChangeEvent, NoteOnEvent, NoteOffEvent, TempoChangeEvent, ControllerType } = alphaTab.midi;
    const s = this.clickSettings.value;
    // A channel of its own: the clicks' channel is muted while the metronome is off.
    const ch = this.clickCh + 2;
    const midi = new MidiFile();
    const track = new MidiTrack();
    track.addEvent(new TempoChangeEvent(0, 500000)); // 120 BPM
    const prog = clickProgram(this.clicksLoaded);
    track.addEvent(new ControlChangeEvent(0, 0, ch, ControllerType.BankSelectCoarse, prog.bank));
    track.addEvent(new ProgramChangeEvent(0, 0, ch, prog.program));
    const v = s.volume / 100;
    track.addEvent(new ControlChangeEvent(0, 0, ch, ControllerType.VolumeCoarse, Math.round(127 * Math.min(1, Math.cbrt(v * v * 1.5)))));
    for (let i = 0; i < 4; i++)
      for (const { key, velocity, at } of clickNotes(i, 4, 4, s, clickKit.peek(), this.clicksLoaded)) {
        const tick = i * 960 + Math.round(at * 960);
        track.addEvent(new NoteOnEvent(0, tick, ch, key, velocity));
        track.addEvent(new NoteOffEvent(0, tick + 100, ch, key, 0));
      }
    track.addEvent(new NoteOffEvent(0, 4 * 960, ch, 0, 0));
    midi.tracks.push(track);
    player.playOneTimeMidiFile(midi);
    this.previewUntil = performance.now() + 2200;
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
    if (!on) this.cancelRest();
    this.loopEnabled.value = on;
    this.applyLoopToPlayer(on);
  }

  loopWholeSong() {
    this.setLoop({ fromBar: 0, toBar: this.barCount.value - 1 });
  }

  /**
   * Scrolls the score so the line with `bar` is in view, unless it already is. alphaTab follows the cursor only
   * while playing, so jumping to a section 100 bars on would otherwise leave the view where it was.
   */
  revealBar(bar: number) {
    const bounds = this.api.boundsLookup?.findMasterBarByIndex(bar);
    if (!bounds) return;
    const box = bounds.staffSystemBounds?.visualBounds ?? bounds.visualBounds;
    const el = this.scrollElement;
    const top = this.container.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop + box.y;
    if (top >= el.scrollTop && top + box.h <= el.scrollTop + el.clientHeight) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The first line: all the way up, so the score's title and tempo stay in view too.
    el.scrollTo({ top: bounds.staffSystemBounds?.index === 0 ? 0 : Math.max(0, top - 16), behavior: smooth ? 'smooth' : 'auto' });
  }

  clearLoop() {
    this.cancelRest();
    this.loop.value = null;
    this.loopEnabled.value = false;
    this.applyLoopToPlayer(false);
  }

  destroy() {
    this.destroyed = true;
    this.stopPackEffect();
    this.stopKitEffect();
    this.cancelRest();
    this.container.removeEventListener('pointerdown', this.onPointerDown, true);
    this.api.destroy();
  }

  // ------------------------------------------------------------ internals

  /** Fetches the packs of the guitars this MIDI plays, one after another (the first guitar first). */
  private async requestPacks() {
    const score = this.api.score;
    if (!score) return;
    const programs = score.tracks
      .filter((tr) => !tr.staves[0]?.isPercussion)
      .flatMap((tr) => [tr.playbackInfo.program, ...instrumentAutomations(tr).map((a) => a.value)]);
    const tones = loadTones();
    const old = new Set(Object.entries(tones).filter(([, v]) => v.samples === 'old').map(([k]) => Number(k)));
    for (const program of packsNeeded(programs, new Set([...this.packsRequested, ...old]))) {
      this.packsRequested.add(program);
      const bytes = await fetchPack(program);
      if (this.destroyed) return;
      if (!bytes) {
        this.packsRequested.delete(program); // offline: try again with the next MIDI
        continue;
      }
      this.packsWaiting.push({ program, bytes });
      this.appendPacks();
    }
    // Then the metronome's sounds; until they are there it clicks with Sonivox's woodblock.
    if (this.clicksRequested) return;
    this.clicksRequested = true;
    const clicks = await fetchClicks();
    if (this.destroyed) return;
    if (!clicks) {
      this.clicksRequested = false;
      return;
    }
    this.packsWaiting.push({ program: CLICKS, bytes: clicks });
    this.appendPacks();
  }

  /** Appends the fetched packs while the player is off (alphaTab pauses while it loads a SoundFont). */
  private appendPacks() {
    if (!this.packsWaiting.length || this.active.peek() || !this.ready.peek() || performance.now() < this.previewUntil) return;
    // tunePack copies: the bytes may be transferred to the worker, and the next song needs them again.
    const tones = loadTones();
    let clicks = false;
    for (const { program, bytes } of this.packsWaiting.splice(0)) {
      if (program === CLICKS) clicks = true;
      this.api.loadSoundFont(program === CLICKS ? bytes.slice() : tunePack(bytes, tones[program]), true);
    }
    if (clicks) {
      // The clicks are written for the new bank and keys.
      this.clicksLoaded = true;
      this.reloadMidi();
    }
  }

  private gapActive(): boolean {
    return this.loopGap.value > 0 && this.loopEnabled.value && !!this.loop.value;
  }

  private startRest() {
    const score = this.api.score;
    const range = this.loop.value;
    if (!score || !range) return;
    const bar = score.masterBars[range.fromBar];
    const changes = score.masterBars.flatMap((mb) =>
      mb.tempoAutomations.filter((a) => a.ratioPosition === 0).map((a) => ({ bar: mb.index, bpm: a.value })),
    );
    const ms = restMs(this.loopGap.value, bar.calculateDuration(), tempoAtBar(score.tempo, changes, range.fromBar), this.tempo.value);
    this.cancelRest();
    this.resting.value = true;
    // With metronome or count-in on, the beat goes on through the rest: one click per beat of the
    // loop's first bar (as alphaTab's metronome does), the first of each bar accented.
    const clicking = this.metronome.value || this.countIn.value;
    if (clicking && ms > 0) {
      const beats = Math.max(1, bar.timeSignatureNumerator);
      const count = this.loopGap.value * beats;
      const c = this.clickSettings.value;
      const kit = this.metronome.value ? clickKit.value : 'metronome'; // count-in: a plain click
      const volume = this.metronome.value ? c.volume : 100;
      const meter = { n: beats, d: (bar.timeSignatureDenominator === 8 ? 8 : 4) as 4 | 8 };
      this.stopRestClicks = playClicks(count, ms / count / 1000, c.accent === 'none' ? 0 : beats, kit, volume, meter);
    }
    this.restTimer = setTimeout(() => {
      this.restTimer = null;
      this.stopRestClicks = null; // all clicks have sounded
      this.resting.value = false;
      if (!this.gapActive()) return;
      // The rest already counted in; skip alphaTab's count-in bar on the restart. The worker
      // handles these messages in order, so the count-in is back on right after play().
      if (this.countIn.value) this.api.countInVolume = 0;
      this.api.play();
      if (this.countIn.value) this.api.countInVolume = 1;
    }, ms);
  }

  private cancelRest() {
    if (this.restTimer) clearTimeout(this.restTimer);
    this.restTimer = null;
    this.stopRestClicks?.();
    this.stopRestClicks = null;
    this.resting.value = false;
  }

  /** Writes the program of the chosen guitar sound into the score (track and its instrument automations). */
  private setPrograms() {
    const score = this.api.score;
    if (!score) return;
    const sound = this.guitarSound.value;
    for (const tr of score.tracks) {
      if (tr.staves[0]?.isPercussion) continue;
      tr.playbackInfo.program = guitarProgram(this.originalPrograms.get(tr) ?? tr.playbackInfo.program, sound);
      for (const a of instrumentAutomations(tr)) a.value = guitarProgram(this.originalPrograms.get(a) ?? a.value, sound);
    }
  }

  private applyMix() {
    const score = this.api.score;
    if (!score) return;
    // Drop indices of tracks this file doesn't have (e.g. after the file was replaced).
    const { mute, solo } = (this.mix.value = normalizeMix(this.mix.value, score.tracks.length));
    score.tracks.forEach((t, i) => {
      this.api.changeTrackMute([t], this.musicMuted.value || mute.includes(i));
      this.api.changeTrackSolo([t], solo.includes(i));
    });
    this.applyClicks();
  }

  /**
   * Writes the metronome as notes on a channel of its own (see tabclick.ts): one per beat, from
   * alphaTab's metronome events, with our sound and accents.
   */
  private addClicks(midi: alphaTab.midi.MidiFile) {
    const events = midi.events;
    const beats = events.filter((e): e is alphaTab.midi.AlphaTabMetronomeEvent => e instanceof alphaTab.midi.AlphaTabMetronomeEvent);
    const used = events.flatMap((e) => ('channel' in e && typeof e.channel === 'number' ? [e.channel] : []));
    if (!beats.length) {
      this.clickCh = null;
      return;
    }
    const ch = (this.clickCh = clickChannel(used));
    const s = this.clickSettings.value;
    const kit = clickKit.peek();
    const { MidiTrack, ProgramChangeEvent, ControlChangeEvent, NoteOnEvent, NoteOffEvent, ControllerType } = alphaTab.midi;
    const track = new MidiTrack();
    const prog = clickProgram(this.clicksLoaded);
    track.addEvent(new ControlChangeEvent(0, 0, ch, ControllerType.BankSelectCoarse, prog.bank));
    track.addEvent(new ProgramChangeEvent(0, 0, ch, prog.program));
    track.addEvent(new ControlChangeEvent(0, 0, ch, ControllerType.VolumeCoarse, 127));
    track.addEvent(new ControlChangeEvent(0, 0, ch, ControllerType.PanCoarse, 64));
    const perBar = beatsPerBar(beats.map((b) => b.metronomeNumerator));
    beats.forEach((b, i) => {
      const dur = b.metronomeDurationInTicks;
      // Shorter than the shortest step (a sixteenth), so a note never ends the next one on the same key.
      const len = Math.min(100, Math.floor(dur / 8));
      for (const { key, velocity, at } of clickNotes(b.metronomeNumerator, perBar[i], denominatorOf(dur), s, kit, this.clicksLoaded)) {
        const tick = b.tick + Math.round(at * dur);
        track.addEvent(new NoteOnEvent(0, tick, ch, key, velocity));
        track.addEvent(new NoteOffEvent(0, tick + len, ch, key, 0));
      }
    });
    midi.tracks.push(track);
  }

  /** Clicks on or off, their volume, and audible while another track is solo. */
  private applyClicks() {
    const player = this.api.player;
    this.api.metronomeVolume = 0; // alphaTab's own click; ours replaces it
    if (!player || this.clickCh === null) return;
    const on = this.metronome.value;
    const v = this.clickSettings.value.volume / 100;
    player.setChannelVolume(this.clickCh, on ? v * v * 1.5 : 0);
    player.setChannelMute(this.clickCh, !on);
    player.setChannelSolo(this.clickCh, on && this.mix.value.solo.length > 0);
  }

  /** Shifts the sound of all pitched tracks (bass too, so the parts stay in tune with each other). */
  private applyCapo() {
    const score = this.api.score;
    if (!score) return;
    const shift = capoShift(this.capo.value, this.playCapo.value);
    for (const tr of score.tracks) if (!tr.staves[0]?.isPercussion) this.api.changeTrackTranspositionPitch([tr], shift);
  }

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
    // With a rest between repetitions, alphaTab stops at the end and we restart it after the rest.
    api.isLooping = this.loopGap.value === 0;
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

/** Guitar Pro files also set the instrument by automation (usually on the first beat). */
function instrumentAutomations(track: alphaTab.model.Track): alphaTab.model.Automation[] {
  const out: alphaTab.model.Automation[] = [];
  for (const staff of track.staves)
    for (const bar of staff.bars)
      for (const voice of bar.voices)
        for (const beat of voice.beats)
          for (const a of beat.automations) if (a.type === alphaTab.model.AutomationType.Instrument) out.push(a);
  return out;
}

/** Marks the clicks SoundFont in packsWaiting. */
const CLICKS = -1;
let clickBytes: Promise<Uint8Array | null> | null = null;

/** The metronome's SoundFont, fetched once per visit (null: not available, e.g. offline). */
function fetchClicks(): Promise<Uint8Array | null> {
  clickBytes ??= fetch(new URL(CLICKS_PATH, document.baseURI))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((b) => new Uint8Array(b))
    .catch(() => {
      clickBytes = null;
      return null;
    });
  return clickBytes;
}

/** Fetched guitar packs, shared by every song opened during the visit (null: not available, e.g. offline). */
const packBytes = new Map<number, Promise<Uint8Array | null>>();

export function fetchPack(program: number): Promise<Uint8Array | null> {
  let bytes = packBytes.get(program);
  if (!bytes) {
    bytes = fetch(new URL(packPath(program), document.baseURI))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => new Uint8Array(b))
      .catch(() => {
        packBytes.delete(program);
        return null;
      });
    packBytes.set(program, bytes);
  }
  return bytes;
}

/** "8-string guitar", "5-string bass", "Drums", … from the track's tuning and MIDI program. */
function trackKind(track: alphaTab.model.Track): string {
  const staff = track.staves[0];
  const m = t().player;
  if (staff?.isPercussion) return m.drums;
  const program = track.playbackInfo.program;
  const strings = staff?.tuning?.length ?? 0;
  const instrument = program >= 32 && program <= 39 ? m.bass : program >= 24 && program <= 31 ? m.guitar : '';
  if (strings && instrument) return m.nString(strings, instrument);
  return instrument ? instrument[0].toUpperCase() + instrument.slice(1) : strings ? m.nStrings(strings) : '';
}

function isStringStaff(staff: alphaTab.model.Staff): boolean {
  return !staff.isPercussion && staff.tuning.length > 0;
}
