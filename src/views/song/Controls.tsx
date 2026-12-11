// The player's control bar on a computer: a calm bar with the loop's bars and the count-in behind menus.
// (On a phone: song/PhonePlayer.tsx and its drawer.)
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { useDismiss } from '../hooks';
import { LOOP_GAPS, normalizeLoopGap } from '../../lib/mix';
import { TEMPO_MAX, TEMPO_MIN, TEMPO_STEP, type TabPlayer } from '../../lib/player';
import { TabClickOptions } from '../TabClickOptions';
import { MuteButton } from './Sound';
import { t } from '../../lib/i18n';

/**
 * Stop joins Play, the loop is one button with its bars in a menu, count-in sits in the metronome menu,
 * trainer and metronome at the right end. The track is in the sound menu (SoundMenu).
 */
export function Controls({ p, trainerOpen, toggleTrainer }: { p: TabPlayer; trainerOpen: boolean; toggleTrainer: () => void }) {
  const bars = p.barCount.value;
  const L = t().song;
  const countIn = (
    <button class={p.countIn.value ? 'active' : ''} aria-pressed={p.countIn.value} onClick={() => p.setCountIn(!p.countIn.value)}>
      {L.countIn}
    </button>
  );
  const trainer = (
    <button class={trainerOpen ? 'active' : ''} aria-pressed={trainerOpen} onClick={toggleTrainer} title={L.trainerTitle} aria-label={L.trainer}>
      {L.trainerButton}
    </button>
  );
  const metronome = (extra?: ComponentChildren) => (
    <span class="split">
      <button class={p.metronome.value ? 'active' : ''} aria-pressed={p.metronome.value} onClick={() => p.setMetronome(!p.metronome.value)}>
        {L.metronome}
      </button>
      <TabClickOptions p={p} extra={extra} />
    </span>
  );

  return (
    <div class="controls calm">
      <span class="split play-split">
        <button class="play primary" disabled={!p.ready.value} onClick={() => p.playPause()} title={L.keySpace}>
          {p.active.value ? L.pause : L.play}
        </button>
        <button class="primary to-start" onClick={() => p.stop()} title={L.toStart} aria-label={L.toStart}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M5 4h2.5v16H5zM20 4v16L8.5 12z" />
          </svg>
        </button>
      </span>
      <MuteButton p={p} />
      <span class="pos muted">{L.barOf(p.currentBar.value + 1, bars)}</span>
      {!p.ready.value && !p.loading.value && <span class="muted small">{L.loadingSounds}</span>}
      <LoopMenu p={p} />
      <TempoControl p={p} />
      <div class="group end">
        {trainer}
        {metronome(<section class="count-in-row">{countIn}</section>)}
      </div>
    </div>
  );
}

function LoopToggle({ p, label }: { p: TabPlayer; label: string }) {
  const loop = p.loop.value;
  const L = t().song;
  return (
    <button
      class={`${p.loopEnabled.value ? 'active' : ''} ${p.resting.value ? 'resting' : ''}`}
      aria-pressed={p.loopEnabled.value}
      disabled={!loop}
      onClick={() => p.setLoopEnabled(!p.loopEnabled.value)}
      title={loop ? L.loopTitle : L.selectBarsFirst}
    >
      {label}
    </button>
  );
}

/** From/to bar fields, the rest between repetitions, and remove (in the loop menu). */
function LoopFields({ p }: { p: TabPlayer }) {
  const loop = p.loop.value;
  const bars = p.barCount.value;
  const num = (e: Event) => Number((e.target as HTMLInputElement).value) - 1;
  const L = t().song;
  return (
    <>
      <label class="inline">
        {L.bars}
        <input
          type="number"
          min={1}
          max={bars}
          value={loop ? loop.fromBar + 1 : ''}
          aria-label={L.loopFrom}
          placeholder="–"
          onChange={(e) => p.setLoop({ fromBar: num(e), toBar: Math.max(num(e), loop?.toBar ?? num(e)) })}
        />
        {L.to}
        <input
          type="number"
          min={1}
          max={bars}
          value={loop ? loop.toBar + 1 : ''}
          aria-label={L.loopTo}
          placeholder="–"
          onChange={(e) => p.setLoop({ fromBar: Math.min(num(e), loop?.fromBar ?? num(e)), toBar: num(e) })}
        />
      </label>
      <label class="loop-gap" title={L.restTitle}>
        <span class="muted">{L.restLabel}</span>
        <select value={p.loopGap.value} onChange={(e) => p.setLoopGap(normalizeLoopGap(Number((e.target as HTMLSelectElement).value)))}>
          {LOOP_GAPS.map((g) => (
            <option key={g} value={g}>
              {g === 0 ? L.noRest : L.rest(g)}
            </option>
          ))}
        </select>
      </label>
      {loop && <button onClick={() => p.clearLoop()}>✕ {L.removeLoop}</button>}
    </>
  );
}

/** Computer: one loop button that shows its bars (click: on/off) and a menu with the bar fields and rest. */
function LoopMenu({ p }: { p: TabPlayer }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const loop = p.loop.value;
  const L = t().song;
  return (
    <div class="split loop-menu" ref={ref}>
      <LoopToggle p={p} label={loop ? L.loopBarsLong(loop.fromBar + 1, loop.toBar + 1) : L.loop} />
      <button class={`metro-options-button ${open ? 'active' : ''}`} aria-expanded={open} aria-label={L.loopOptions} title={L.loopOptions} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div class="loop-popover" role="dialog" aria-label={L.loopOptions}>
          <LoopFields p={p} />
          <p class="muted small">{L.loopHint}</p>
        </div>
      )}
    </div>
  );
}

/** Tempo: −, slider, +, percent and BPM (double-click resets to 100 %). Also in the focus bar. */
export function TempoControl({ p }: { p: TabPlayer }) {
  const L = t().song;
  return (
    <div class="group tempo">
      <button onClick={() => p.setTempo(p.tempo.value - TEMPO_STEP)} title={L.slower} aria-label={L.slower}>
        −
      </button>
      <input
        type="range"
        min={TEMPO_MIN}
        max={TEMPO_MAX}
        step={TEMPO_STEP}
        value={p.tempo.value}
        aria-label={L.tempo}
        aria-valuetext={`${p.tempo.value}%`}
        onInput={(e) => p.setTempo(Number((e.target as HTMLInputElement).value))}
      />
      <button onClick={() => p.setTempo(p.tempo.value + TEMPO_STEP)} title={L.faster} aria-label={L.faster}>
        +
      </button>
      <span class="tempo-value" onDblClick={() => p.setTempo(100)} title={L.resetTempo}>
        {p.tempo.value}%<span class="muted"> · {Math.round((p.baseBpm.value * p.tempo.value) / 100)} BPM</span>
      </span>
    </div>
  );
}
