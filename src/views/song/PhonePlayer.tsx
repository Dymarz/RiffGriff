// Phone layout of the tab player: a bar at the bottom with play, loop and tempo; everything else (timer,
// ✓ Clean, bars, rest, metronome, count-in, trainer, track and sound, sections and notes) in a drawer behind
// "⋯". On the score: zoom and focus mode (ScoreTools).
import type { ComponentChildren } from 'preact';
import type { Signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { TEMPO_STEP, type TabPlayer } from '../../lib/player';
import type { PracticeTimer } from '../../lib/practice';
import { t } from '../../lib/i18n';
import { Drawer } from '../Drawer';
import { Controls } from './Controls';
import { PracticeClock } from './PracticeClock';
import { CapoSelect, GuitarSelect, TrackPicker } from './Sound';
import { saveScoreScale, stepScale } from './scoreScale';
import { NotationViewSelect } from './NotationView';

export function PhonePlayer({
  p,
  path,
  manual,
  timer,
  trainerOpen,
  toggleTrainer,
  trackInBar,
  setTrackInBar,
  onClean,
  panel,
}: {
  p: TabPlayer;
  path: string;
  manual: Signal<boolean>;
  timer: PracticeTimer;
  trainerOpen: boolean;
  toggleTrainer: () => void;
  trackInBar: boolean;
  setTrackInBar: (v: boolean) => void;
  /** "✓ Clean" (in the section bar on a computer). */
  onClean: () => void;
  /** Sections and notes, as in the side panel on a computer. */
  panel: ComponentChildren;
}) {
  const [more, setMore] = useState(false);
  const loop = p.loop.value;
  const L = t().song;
  return (
    <>
      <div class="phone-player" role="toolbar" aria-label={L.player}>
        <button class="play primary" disabled={!p.ready.value} onClick={() => p.playPause()}>
          {p.active.value ? L.pause : L.play}
        </button>
        <button
          class={`${p.loopEnabled.value ? 'active' : ''} ${p.resting.value ? 'resting' : ''}`}
          aria-pressed={p.loopEnabled.value}
          disabled={!loop}
          onClick={() => p.setLoopEnabled(!p.loopEnabled.value)}
          title={loop ? L.loopTitle : L.selectBarsFirst}
        >
          {loop ? L.loopBars(loop.fromBar + 1, loop.toBar + 1) : L.loop}
        </button>
        <button onClick={() => p.setTempo(p.tempo.value - TEMPO_STEP)} aria-label={L.slower}>
          −
        </button>
        <span class="phone-tempo" aria-live="polite">
          {p.tempo.value}%<small>{Math.round((p.baseBpm.value * p.tempo.value) / 100)} BPM</small>
        </span>
        <button onClick={() => p.setTempo(p.tempo.value + TEMPO_STEP)} aria-label={L.faster}>
          +
        </button>
        <button class={`more ${more ? 'active' : ''}`} aria-expanded={more} onClick={() => setMore(!more)} aria-label={L.moreControls} title={L.moreControls}>
          <span aria-hidden="true">⋯</span>
        </button>
      </div>
      {/* Stays mounted while closed, so the sections/notes tab and open popovers keep their state. */}
      <Drawer label={L.moreControls} open={more} onClose={() => setMore(false)} class="song-drawer">
        <div class="drawer-line">
          <PracticeClock p={p} manual={manual} timer={timer} />
          <button class="clean-button" onClick={onClean} title={t().sections.cleanTitle(p.tempo.value)}>
            {t().sections.cleanAt(p.tempo.value)}
          </button>
        </div>
        <Controls p={p} path={path} trainerOpen={trainerOpen} toggleTrainer={toggleTrainer} trackInBar={trackInBar} setTrackInBar={setTrackInBar} />
        <div class="drawer-line sound-line">
          {!trackInBar && <TrackPicker p={p} path={path} inBar={false} />}
          <CapoSelect p={p} path={path} />
          <GuitarSelect p={p} path={path} />
          <NotationViewSelect p={p} />
        </div>
        {panel}
      </Drawer>
    </>
  );
}

/**
 * Floating buttons on the score (phones): notation size −/+ and focus mode. In focus mode only the score is
 * shown, in full screen where the browser allows it; one small button leads back.
 */
export function ScoreTools({ p, focus, setFocus }: { p: TabPlayer; focus: boolean; setFocus: (on: boolean) => void }) {
  const L = t().song;
  if (focus) {
    return (
      <div class="score-tools focus-exit">
        <button class="icon" onClick={() => setFocus(false)} aria-label={L.focusExit} title={L.focusExit}>
          <FocusIcon exit />
        </button>
      </div>
    );
  }
  return (
    <div class="score-tools" role="group" aria-label={L.notationSize}>
      <ZoomButtons p={p} phone />
      <button class="icon" onClick={() => setFocus(true)} aria-label={L.focus} title={L.focus}>
        <FocusIcon />
      </button>
    </div>
  );
}

/** Notation size − 80 % +, stored per layout (phone or computer). */
export function ZoomButtons({ p, phone }: { p: TabPlayer; phone: boolean }) {
  const L = t().song;
  const zoom = (dir: 1 | -1) => {
    const next = stepScale(p.scale.value, dir, phone);
    saveScoreScale(next, phone);
    p.setScale(next);
  };
  return (
    <>
      <button class="icon" onClick={() => zoom(-1)} aria-label={L.notationSmaller} title={L.notationSmaller}>
        −
      </button>
      <span class="zoom-value" aria-live="polite">
        {Math.round(p.scale.value * 100)}%
      </span>
      <button class="icon" onClick={() => zoom(1)} aria-label={L.notationLarger} title={L.notationLarger}>
        +
      </button>
    </>
  );
}

export function FocusIcon({ exit = false }: { exit?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
      <path d={exit ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
    </svg>
  );
}
