// How the tab sounds: track picker, capo, guitar sound, mute/solo per track.
import { useState } from 'preact/hooks';
import {
  CAPO_MAX,
  GUITAR_SOUNDS,
  audible,
  isEmptyMix,
  normalizeGuitarSound,
  toggleIn,
  type GuitarSound,
  type TrackMix,
} from '../../lib/mix';
import type { TabPlayer } from '../../lib/player';
import { patchSong } from '../../lib/actions';
import { useDismiss } from '../hooks';
import { t } from '../../lib/i18n';

export function TrackPicker({ p, path, inBar }: { p: TabPlayer; path: string; inBar: boolean }) {
  const tracks = p.tracks.value;
  const kinds = p.trackKinds.value;
  if (tracks.length < 2) return null;
  const current = p.trackIndex.value;
  const L = t().song;
  return (
    <div class={`track-picker ${inBar ? 'in-bar' : 'in-title'}`}>
    <label title={kinds[current] ? L.trackTitle(kinds[current]) : L.track}>
      <GuitarIcon />
      <span class={inBar ? 'sr-only' : 'muted'}>{L.track}</span>
      <select value={current} onChange={(e) => p.setTrack(Number((e.target as HTMLSelectElement).value))}>
        {tracks.map((t, i) => (
          <option key={i} value={i}>
            {t}
            {!inBar && kinds[i] ? ` · ${kinds[i]}` : ''}
          </option>
        ))}
      </select>
    </label>
    <MixButton p={p} path={path} />
    </div>
  );
}

export function GuitarIcon() {
  return (
    <svg class="guitar-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M13 11l7-7M18.5 2.5l3 3" />
      <path d="M10.5 9.5c-1.5-1.5-4-1-5 .5-.6.9-.5 2-1.6 2.6C2.2 13.3 2 15.6 3.6 17.6l2.8 2.8c2 1.6 4.3 1.4 5-.3.6-1.1 1.7-1 2.6-1.6 1.5-1 2-3.5.5-5z" />
      <circle cx="9" cy="15" r="1.5" />
    </svg>
  );
}

/**
 * Tabs written with a capo: choose the capo fret to *hear* (e.g. none when practising without capo).
 * The notation and fret numbers stay as written; stored per song.
 */
export function CapoSelect({ p, path }: { p: TabPlayer; path: string }) {
  const capo = p.capo.value;
  if (!p.hasPitched.value) return null;
  const play = p.playCapo.value;
  const L = t().song;
  const set = (v: string) => {
    const fret = v === '' ? null : Number(v);
    p.setPlayCapo(fret === capo ? null : fret);
    patchSong(path, { playCapo: fret === null || fret === capo ? undefined : fret });
  };
  const frets = Array.from({ length: Math.max(capo, CAPO_MAX) + 1 }, (_, i) => i);
  return (
    <label class={`sound-select capo-select ${play !== null ? 'changed' : ''}`} title={L.capoTitle(capo)}>
      <span class="muted">{L.capoSound}</span>
      <select value={play === null ? '' : String(play)} onChange={(e) => set((e.target as HTMLSelectElement).value)}>
        <option value="">{L.capoAsWritten(capo)}</option>
        {frets
          .filter((f) => f !== capo)
          .map((f) => (
            <option key={f} value={f}>
              {f === 0 ? L.capoNone : L.capoAt(f)}
            </option>
          ))}
      </select>
    </label>
  );
}

/** Play the guitar tracks with another guitar sound (nylon, clean, distorted …); stored per song. */
export function GuitarSelect({ p, path }: { p: TabPlayer; path: string }) {
  if (!p.hasGuitar.value) return null;
  const sound = p.guitarSound.value;
  const L = t().song;
  const set = (v: GuitarSound) => {
    p.setGuitarSound(v);
    patchSong(path, { guitarSound: v === 'tab' ? undefined : v });
  };
  return (
    <label class={`sound-select guitar-select ${sound !== 'tab' ? 'changed' : ''}`} title={L.guitarTitle}>
      <span class="muted">{L.guitarLabel}</span>
      <select value={sound} onChange={(e) => set(normalizeGuitarSound((e.target as HTMLSelectElement).value))}>
        {GUITAR_SOUNDS.map((g) => (
          <option key={g} value={g}>
            {L.guitarSounds[g]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Mute and solo per track, stored per song. Only for files with more than one track. */
export function MixButton({ p, path }: { p: TabPlayer; path: string }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const tracks = p.tracks.value;
  const kinds = p.trackKinds.value;
  const mix = p.mix.value;

  if (tracks.length < 2) return null;

  const set = (next: TrackMix) => {
    p.setMix(next);
    patchSong(path, { mix: isEmptyMix(next) ? undefined : next });
  };
  const shown = p.trackIndex.value;
  const active = !isEmptyMix(mix);
  const L = t().song;
  return (
    <div class="mix" ref={ref}>
      <button class={active ? 'active' : ''} onClick={() => setOpen(!open)} aria-expanded={open} title={L.mixTitle}>
        {L.mix}
      </button>
      {open && (
        <div class="mix-popover" role="dialog" aria-label={L.mixLabel}>
          <table>
            <tbody>
              {tracks.map((t, i) => (
                <tr key={i} class={audible(mix, i) ? '' : 'silent'}>
                  <td>
                    {t}
                    {kinds[i] && <span class="muted small"> · {kinds[i]}</span>}
                    {i === shown && <span class="muted small"> · {L.shown}</span>}
                  </td>
                  <td>
                    <button
                      class={`ms ${mix.mute.includes(i) ? 'active' : ''}`}
                      aria-pressed={mix.mute.includes(i)}
                      onClick={() => set({ ...mix, mute: toggleIn(mix.mute, i) })}
                      title={L.mute}
                    >
                      M
                    </button>
                    <button
                      class={`ms ${mix.solo.includes(i) ? 'active' : ''}`}
                      aria-pressed={mix.solo.includes(i)}
                      onClick={() => set({ ...mix, solo: toggleIn(mix.solo, i) })}
                      title={L.solo}
                    >
                      S
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div class="mix-actions">
            <button onClick={() => set({ mute: [shown], solo: [] })} title={L.playAlongTitle}>
              {L.playAlong}
            </button>
            <button onClick={() => set({ mute: [], solo: [shown] })}>{L.onlyThis}</button>
            <button disabled={!active} onClick={() => set({ mute: [], solo: [] })}>
              {L.reset}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Computer: everything about how the tab sounds behind one button next to the title (track + mix, capo,
 * guitar sound). The button names the track and what differs from the tab, and is marked while something does.
 */
export function SoundMenu({ p, path }: { p: TabPlayer; path: string }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const tracks = p.tracks.value;
  const multi = tracks.length > 1;
  if (!multi && !p.hasPitched.value && !p.hasGuitar.value) return null;
  const L = t().song;
  const play = p.playCapo.value;
  const sound = p.guitarSound.value;
  const parts = [
    multi ? tracks[p.trackIndex.value] : null,
    play !== null ? L.capoShort(play) : null,
    sound !== 'tab' ? L.guitarSounds[sound] : null,
  ].filter(Boolean);
  const changed = play !== null || sound !== 'tab' || !isEmptyMix(p.mix.value);
  return (
    <div class="sound-menu" ref={ref}>
      <button class={`${changed ? 'changed' : ''} ${open ? 'active' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)} title={L.soundTitle}>
        <GuitarIcon />
        {L.sound}
        {parts.length > 0 && <span class="muted sound-summary"> · {parts.join(' · ')}</span>}
        <span aria-hidden="true"> ▾</span>
      </button>
      {open && (
        <div class="sound-popover" role="dialog" aria-label={L.sound}>
          <TrackPicker p={p} path={path} inBar={false} />
          <CapoSelect p={p} path={path} />
          <GuitarSelect p={p} path={path} />
        </div>
      )}
    </div>
  );
}

/** Mutes the music while the player runs on (to play along with the cursor and the metronome). */
export function MuteButton({ p, withLabel = false }: { p: TabPlayer; withLabel?: boolean }) {
  const L = t().song;
  const on = p.musicMuted.value;
  return (
    <button
      class={`mute-music ${on ? 'active' : ''}`}
      aria-pressed={on}
      onClick={() => p.setMusicMuted(!on)}
      title={on ? L.unmuteMusic : L.muteMusic}
      aria-label={withLabel ? undefined : L.musicMuted}
    >
      <SpeakerIcon muted={on} />
      {withLabel && (on ? L.musicOff : L.musicOn)}
    </button>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke-linejoin="round" />
      {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" />}
    </svg>
  );
}
