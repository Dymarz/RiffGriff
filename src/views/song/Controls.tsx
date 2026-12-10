// The player's control bar: play, loop, bars, tempo, rest, metronome, count-in, trainer.
// The track picker sits in it while everything fits on one line (useTrackPickerFit).
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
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
}: {
  p: TabPlayer;
  path: string;
  trainerOpen: boolean;
  toggleTrainer: () => void;
  trackInBar: boolean;
  setTrackInBar: (v: boolean) => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  useTrackPickerFit(barRef, p.tracks.value.length > 1, trackInBar, setTrackInBar);
  const loop = p.loop.value;
  const bars = p.barCount.value;
  const num = (e: Event) => Number((e.target as HTMLInputElement).value) - 1;
  const L = t().song;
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
        <button
          class={`${p.loopEnabled.value ? 'active' : ''} ${p.resting.value ? 'resting' : ''}`}
          aria-pressed={p.loopEnabled.value}
          disabled={!loop}
          onClick={() => p.setLoopEnabled(!p.loopEnabled.value)}
          title={loop ? L.loopTitle : L.selectBarsFirst}
        >
          {L.loop}
        </button>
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
        {loop && (
          <button class="icon" onClick={() => p.clearLoop()} title={L.removeLoop} aria-label={L.removeLoop}>
            <span aria-hidden="true">✕</span>
          </button>
        )}
        <label class="loop-gap" title={L.restTitle}>
          <span class="sr-only">{L.restLabel}</span>
          <select value={p.loopGap.value} onChange={(e) => p.setLoopGap(normalizeLoopGap(Number((e.target as HTMLSelectElement).value)))}>
            {LOOP_GAPS.map((g) => (
              <option key={g} value={g}>
                {g === 0 ? L.noRest : L.rest(g)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <TempoControl p={p} />

      <div class="group">
        <span class="split">
          <button class={p.metronome.value ? 'active' : ''} aria-pressed={p.metronome.value} onClick={() => p.setMetronome(!p.metronome.value)}>
            {L.metronome}
          </button>
          <TabClickOptions p={p} />
        </span>
        <button class={p.countIn.value ? 'active' : ''} aria-pressed={p.countIn.value} onClick={() => p.setCountIn(!p.countIn.value)}>
          {L.countIn}
        </button>
        <button class={trainerOpen ? 'active' : ''} aria-pressed={trainerOpen} onClick={toggleTrainer} title={L.trainerTitle} aria-label={L.trainer}>
          {L.trainerButton}
        </button>
      </div>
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
