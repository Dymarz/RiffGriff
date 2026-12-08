// Phone layout of the tab player: a bar at the bottom with play, loop and tempo; everything else (timer,
// bars, rest, metronome, count-in, trainer, track and sound, sections and notes) in a drawer behind "⋯".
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

export function PhonePlayer({
  p,
  path,
  manual,
  timer,
  trainerOpen,
  toggleTrainer,
  trackInBar,
  setTrackInBar,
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
  /** Sections and notes, as in the side panel on a computer. */
  panel: ComponentChildren;
}) {
  const [more, setMore] = useState(false);
  const loop = p.loop.value;
  const L = t().song;
  const zoom = (dir: 1 | -1) => {
    const next = stepScale(p.scale.value, dir);
    saveScoreScale(next);
    p.setScale(next);
  };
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
          <span class="group score-zoom" role="group" aria-label={L.notationSize}>
            <span class="muted">{L.notationSize}</span>
            <button class="icon" onClick={() => zoom(-1)} aria-label={L.notationSmaller}>
              −
            </button>
            <span class="zoom-value">{Math.round(p.scale.value * 100)} %</span>
            <button class="icon" onClick={() => zoom(1)} aria-label={L.notationLarger}>
              +
            </button>
          </span>
        </div>
        <Controls p={p} path={path} trainerOpen={trainerOpen} toggleTrainer={toggleTrainer} trackInBar={trackInBar} setTrackInBar={setTrackInBar} />
        <div class="drawer-line sound-line">
          {!trackInBar && <TrackPicker p={p} path={path} inBar={false} />}
          <CapoSelect p={p} path={path} />
          <GuitarSelect p={p} path={path} />
        </div>
        {panel}
      </Drawer>
    </>
  );
}
