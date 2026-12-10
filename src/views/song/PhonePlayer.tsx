// Phone layout of the tab player: a bar at the bottom with play, loop and tempo; everything else in a drawer
// behind "⋯" with four tabs (PhoneDrawer.tsx). On the score: zoom and focus mode (ScoreTools).
import type { ComponentChildren } from 'preact';
import type { Signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { TEMPO_STEP, type TabPlayer } from '../../lib/player';
import type { PracticeTimer } from '../../lib/practice';
import type { Section } from '../../lib/sections';
import { t } from '../../lib/i18n';
import { Drawer } from '../Drawer';
import { DrawerTabs, NotesPane, PracticePane, SectionsPane, SoundPane, type DrawerTab } from './PhoneDrawer';
import { saveScoreScale, stepScale } from './scoreScale';

export function PhonePlayer({
  p,
  path,
  manual,
  timer,
  trainerOpen,
  toggleTrainer,
  onClean,
  sections,
  notes,
}: {
  p: TabPlayer;
  path: string;
  manual: Signal<boolean>;
  timer: PracticeTimer;
  trainerOpen: boolean;
  toggleTrainer: () => void;
  /** "✓ Clean" (in the section bar on a computer). */
  onClean: () => void;
  sections: Section[];
  /** The notes field, as in the side panel on a computer. */
  notes: ComponentChildren;
}) {
  const [more, setMore] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('practice');
  const loop = p.loop.value;
  const L = t().song;
  const close = () => setMore(false);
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
        <PhoneTempo p={p} />
        <button class={`more ${more ? 'active' : ''}`} aria-expanded={more} onClick={() => setMore(!more)} aria-label={L.moreControls} title={L.moreControls}>
          <span aria-hidden="true">⋯</span>
        </button>
      </div>
      {/* Stays mounted while closed, so the chosen tab and open popovers keep their state. */}
      <Drawer label={L.moreControls} open={more} onClose={close} class="song-drawer">
        <DrawerTabs
          tabs={[
            ['practice', L.drawerTabs.practice],
            ['sections', L.drawerTabs.sections, sections.length],
            ['sound', L.drawerTabs.sound],
            ['notes', L.drawerTabs.notes],
          ]}
          tab={tab}
          setTab={setTab}
        />
        <div class="drawer-pane" role="tabpanel">
          {tab === 'practice' && (
            <PracticePane p={p} manual={manual} timer={timer} trainerOpen={trainerOpen} toggleTrainer={toggleTrainer} onClean={onClean} />
          )}
          {tab === 'sections' && <SectionsPane p={p} path={path} sections={sections} close={close} />}
          {tab === 'sound' && <SoundPane p={p} path={path} />}
          {tab === 'notes' && <NotesPane notes={notes} />}
        </div>
      </Drawer>
    </>
  );
}

/** Tempo − 75 % · 68 BPM + : the phone's compact tempo control (player bar and focus bar). */
export function PhoneTempo({ p }: { p: TabPlayer }) {
  const L = t().song;
  return (
    <>
      <button onClick={() => p.setTempo(p.tempo.value - TEMPO_STEP)} aria-label={L.slower}>
        −
      </button>
      <span class="phone-tempo" aria-live="polite">
        {p.tempo.value}%<small>{Math.round((p.baseBpm.value * p.tempo.value) / 100)} BPM</small>
      </span>
      <button onClick={() => p.setTempo(p.tempo.value + TEMPO_STEP)} aria-label={L.faster}>
        +
      </button>
    </>
  );
}

/**
 * Floating buttons on the score (phones): notation size −/+ and focus mode. In focus mode only the score is
 * shown, in full screen where the browser allows it, with the focus bar (FocusBar.tsx) at the bottom.
 */
export function ScoreTools({ p, focus, setFocus }: { p: TabPlayer; focus: boolean; setFocus: (on: boolean) => void }) {
  const L = t().song;
  if (focus) return null; // the focus bar has the way back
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
