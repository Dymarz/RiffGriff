// The player's control bar: play, loop, bars, tempo, rest, metronome, count-in, trainer.
// Phone drawer: everything inline; the track picker sits in it while everything fits (useTrackPickerFit).
// Computer (`desktop`): a calm bar with the loop's bars and the count-in behind menus.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useDismiss } from '../hooks';
import { LOOP_GAPS, normalizeLoopGap } from '../../lib/mix';
import { TEMPO_MAX, TEMPO_MIN, TEMPO_STEP, type TabPlayer } from '../../lib/player';
import { TabClickOptions } from '../TabClickOptions';
import { t } from '../../lib/i18n';
import { TrackPicker } from './Sound';

export function Controls({
  p,
  path,
  trainerOpen,
  toggleTrainer,
  trackInBar,
  setTrackInBar,
  desktop = false,
}: {
  p: TabPlayer;
  path: string;
  trainerOpen: boolean;
  toggleTrainer: () => void;
  trackInBar: boolean;
  setTrackInBar: (v: boolean) => void;
  /**
   * The computer's calm bar: stop joins Play, the loop is one button with its bars in a menu, count-in sits in
   * the metronome menu, trainer and metronome at the right end. The track is in the sound menu (SoundMenu).
   */
  desktop?: boolean;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  useTrackPickerFit(barRef, !desktop && p.tracks.value.length > 1, trackInBar, setTrackInBar);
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

  if (desktop) {
    return (
      <div class="controls calm" ref={barRef}>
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

  return (
    <div class="controls" ref={barRef}>
      <button class="play primary" disabled={!p.ready.value} onClick={() => p.playPause()} title={L.keySpace}>
        {p.active.value ? L.pause : L.play}
      </button>
      <button onClick={() => p.stop()} title={L.stop} aria-label={L.stop}>
        <span aria-hidden="true">■</span>
      </button>
      {trackInBar && <TrackPicker p={p} path={path} inBar />}
      <span class="pos muted">{L.barOf(p.currentBar.value + 1, bars)}</span>
      {!p.ready.value && !p.loading.value && <span class="muted small">{L.loadingSounds}</span>}

      <div class="group">
        <LoopToggle p={p} label={L.loop} />
        <LoopFields p={p} />
      </div>

      <TempoControl p={p} />

      <div class="group">
        {metronome()}
        {countIn}
        {trainer}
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

/** From/to bar fields, remove, and the rest between repetitions. */
function LoopFields({ p, menu = false }: { p: TabPlayer; menu?: boolean }) {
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
      {loop && !menu && (
        <button class="icon" onClick={() => p.clearLoop()} title={L.removeLoop} aria-label={L.removeLoop}>
          <span aria-hidden="true">✕</span>
        </button>
      )}
      <label class="loop-gap" title={L.restTitle}>
        <span class={menu ? 'muted' : 'sr-only'}>{L.restLabel}</span>
        <select value={p.loopGap.value} onChange={(e) => p.setLoopGap(normalizeLoopGap(Number((e.target as HTMLSelectElement).value)))}>
          {LOOP_GAPS.map((g) => (
            <option key={g} value={g}>
              {g === 0 ? L.noRest : L.rest(g)}
            </option>
          ))}
        </select>
      </label>
      {loop && menu && <button onClick={() => p.clearLoop()}>✕ {L.removeLoop}</button>}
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
          <LoopFields p={p} menu />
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

/**
 * Keeps the track picker in the control bar while everything fits on one line there. Otherwise it
 * moves next to the song title. Measures the bar's items instead of using a breakpoint, because
 * the themes have buttons of different widths.
 */
export function useTrackPickerFit(barRef: { current: HTMLDivElement | null }, multi: boolean, inBar: boolean, setInBar: (v: boolean) => void) {
  const pickerWidth = useRef(170);
  const check = () => {
    const bar = barRef.current;
    if (!bar || !multi) return;
    const cs = getComputedStyle(bar);
    const gap = parseFloat(cs.columnGap) || 0;
    const room = bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let need = 0;
    let n = 0;
    for (const el of bar.children as HTMLCollectionOf<HTMLElement>) {
      if (el.classList.contains('track-picker')) {
        pickerWidth.current = el.offsetWidth;
        continue;
      }
      need += el.offsetWidth;
      n++;
    }
    need += pickerWidth.current + gap * n;
    // A little slack before moving back, so it doesn't flip while widths change by a pixel.
    const fits = inBar ? need <= room : need + 16 <= room;
    if (fits !== inBar) setInBar(fits);
  };
  useLayoutEffect(check); // after every render: buttons appear and labels change width
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const ro = new ResizeObserver(check);
    ro.observe(bar);
    return () => ro.disconnect();
  });
}
