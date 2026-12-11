// Plays a short phrase on one guitar with given sound settings (Settings view). Its own small alphaTab
// instance, outside the visible page: Sonivox plus the tuned pack, like a song's player (player.ts).
import * as alphaTab from '@coderline/alphatab';
import { signal } from '@preact/signals';
import { fetchPack } from './player';
import { type GuitarTone, tunePack } from './guitartone';

const CHORD = '(0.6 2.5 2.4 0.3 0.2 0.1)';
const ARPEGGIO = `0.6.8 2.5.8 2.4.8 0.3.8 0.2.8 0.1.8 0.2.8 0.3.8 | ${CHORD}.2 ${CHORD}.2`;
const POWER = '(0.6 2.5).8 (0.6 2.5).8 (0.6 2.5).8 (0.6 2.5).8 (3.6 5.5).4 (5.6 7.5).4 | (0.6 2.5 2.4).2 r.2';
const MUTED = '0.6.8 0.6.8 3.6.8 0.6.8 5.6.8 0.6.8 3.6.8 2.6.8 | 0.6.2 r.2';

/** alphaTex of the phrase for a General MIDI guitar program. */
export function phraseTex(program: number): string {
  const notes = program === 29 || program === 30 ? POWER : program === 28 ? MUTED : ARPEGGIO;
  return `\\tempo 100 \\track "Guitar" \\instrument ${program} . ${notes}`;
}

export class TonePreview {
  /** Program that is sounding now, null when silent. */
  readonly playing = signal<number | null>(null);
  private api: alphaTab.AlphaTabApi | null = null;
  private host: HTMLElement | null = null;
  private sonivox: Promise<Uint8Array> | null = null;
  private waitingForMidi = false;

  async play(program: number, tone: GuitarTone) {
    const api = this.ensureApi();
    this.sonivox ??= fetch(new URL('soundfont/sonivox.sf2', document.baseURI))
      .then((r) => r.arrayBuffer())
      .then((b) => new Uint8Array(b));
    const [base, pack] = await Promise.all([this.sonivox, tone.samples === 'new' ? fetchPack(program) : null]);
    api.stop();
    api.loadSoundFont(base.slice(), false);
    if (pack) api.loadSoundFont(tunePack(pack, tone), true);
    this.playing.value = program;
    this.waitingForMidi = true;
    api.tex(phraseTex(program));
  }

  stop() {
    this.api?.stop();
    this.playing.value = null;
  }

  destroy() {
    this.api?.destroy();
    this.host?.remove();
    this.api = null;
    this.host = null;
  }

  private ensureApi(): alphaTab.AlphaTabApi {
    if (this.api) return this.api;
    const host = (this.host = document.createElement('div'));
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;';
    document.body.append(host);
    const base = document.baseURI;
    const api = (this.api = new alphaTab.AlphaTabApi(host, {
      core: { fontDirectory: new URL('font/', base).href },
      player: { playerMode: alphaTab.PlayerMode.EnabledSynthesizer, enableCursor: false, enableUserInteraction: false },
    }));
    api.metronomeVolume = 0;
    // The phrase starts once its MIDI and the SoundFonts loaded before it are ready (the worker keeps the order).
    api.playerReady.on(() => {
      if (!this.waitingForMidi || !api.isReadyForPlayback) return;
      this.waitingForMidi = false;
      api.play();
    });
    api.midiLoaded.on(() => {
      if (!this.waitingForMidi || !api.isReadyForPlayback) return;
      this.waitingForMidi = false;
      api.play();
    });
    api.playerFinished.on(() => (this.playing.value = null));
    return api;
  }
}
