// Metronome in the sheet music view: on/off, BPM, time signature, tap tempo, and a popover for accents,
// grouping, subdivision, sound and volume. Settings per piece.
import { Fragment } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Metronome } from '../lib/click';
import { updateSong } from '../lib/library';
import {
  BPM_MAX,
  BPM_MIN,
  CLICK_SOUNDS,
  METER_PRESETS,
  NUMERATOR_MAX,
  SUBDIVISIONS,
  type MetronomeSettings,
  clampBpm,
  currentTaps,
  cycleAccent,
  groupStarts,
  groupingsFor,
  normalizeMetronome,
  parseMeter,
  tapTempo,
  withGrouping,
  withMeter,
} from '../lib/metronome';
import { library, mutate } from '../lib/store';
import { t } from '../lib/i18n';

/** `onStart` runs when the metronome is switched on (the view starts its practice timer then). */
export function SheetMetronome({ path, onStart }: { path: string; onStart: () => void }) {
  const settings = normalizeMetronome(library.value.songs[path]?.metronome);
  const m = useMemo(() => new Metronome(settings), [path]);
  const taps = useRef<number[]>([]);
  const [custom, setCustom] = useState(false);
  useEffect(() => () => m.destroy(), [m]);
  useEffect(() => m.set(settings), [m, JSON.stringify(settings)]);
  const save = (next: MetronomeSettings) =>
    mutate((lib) => (lib.songs[path] ? updateSong(lib, path, { metronome: normalizeMetronome(next) }) : lib));
  const toggle = () => {
    if (!m.running.value) onStart();
    m.toggle();
  };
  // M switches the metronome on and off.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'm' && e.key !== 'M') return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const tap = () => {
    taps.current = currentTaps([...taps.current, performance.now()]).slice(-5);
    const bpm = tapTempo(taps.current);
    if (bpm) save({ ...settings, bpm });
  };
  const on = m.running.value;
  const beat = m.beat.value;
  const meter = parseMeter(settings.meter)!;
  const isPreset = (METER_PRESETS as readonly string[]).includes(settings.meter);
  const showCustom = custom || !isPreset;
  const L = t().metronome;
  return (
    <div class="group sheet-metronome">
      <button class={on ? 'active' : ''} aria-pressed={on} onClick={toggle} title={L.title}>
        <span class={`beat-led ${beat >= 0 ? (m.level.value === 3 ? 'accent' : 'on') : ''}`} key={m.pulse.value} aria-hidden="true" />
        {L.label}
      </button>
      <button class="icon" onClick={() => save({ ...settings, bpm: settings.bpm - 1 })} aria-label={L.slower} title={L.slower}>
        −
      </button>
      <label class="inline bpm" title={L.bpmTitle}>
        <input
          type="number"
          min={BPM_MIN}
          max={BPM_MAX}
          value={settings.bpm}
          aria-label={L.bpm}
          onChange={(e) => save({ ...settings, bpm: clampBpm(Number((e.target as HTMLInputElement).value) || settings.bpm) })}
        />
        <span class="muted">BPM</span>
      </label>
      <button class="icon" onClick={() => save({ ...settings, bpm: settings.bpm + 1 })} aria-label={L.faster} title={L.faster}>
        +
      </button>
      <select
        value={showCustom ? 'custom' : settings.meter}
        aria-label={L.meterLabel}
        title={L.meterLabel}
        onChange={(e) => {
          const v = (e.target as HTMLSelectElement).value;
          setCustom(v === 'custom');
          if (v !== 'custom') save(withMeter(settings, v));
        }}
      >
        {METER_PRESETS.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
        <option value="custom">{L.custom}…</option>
      </select>
      {showCustom && (
        <span class="meter-custom">
          <input
            type="number"
            min={1}
            max={NUMERATOR_MAX}
            value={meter.n}
            aria-label={L.numerator}
            onChange={(e) => save(withMeter(settings, `${Number((e.target as HTMLInputElement).value) || meter.n}/${meter.d}`))}
          />
          <span aria-hidden="true">/</span>
          <select
            value={meter.d}
            aria-label={L.denominator}
            onChange={(e) => save(withMeter(settings, `${meter.n}/${(e.target as HTMLSelectElement).value}`))}
          >
            <option value={4}>4</option>
            <option value={8}>8</option>
          </select>
        </span>
      )}
      <button onClick={tap} title={L.tapTitle}>
        {L.tap}
      </button>
      <MetronomeOptions m={m} settings={settings} save={save} />
    </div>
  );
}

/** "Sound & accents" button with its popover. */
function MetronomeOptions({ m, settings, save }: { m: Metronome; settings: MetronomeSettings; save: (s: MetronomeSettings) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);
  const meter = parseMeter(settings.meter)!;
  const groupings = groupingsFor(meter);
  const grouping = settings.grouping.join('+');
  const beat = m.running.value ? m.beat.value : -1;
  const starts = new Set(groupStarts(settings.grouping));
  const L = t().metronome;
  return (
    <div class="metro-options" ref={ref}>
      <button class={`metro-options-button ${open ? 'active' : ''}`} aria-expanded={open} aria-label={L.options} title={L.options} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
          <path d="M3 5h8M15 5h2M3 10h2M9 10h8M3 15h10M17 15h0" />
          <circle cx="13" cy="5" r="2" />
          <circle cx="7" cy="10" r="2" />
          <circle cx="15" cy="15" r="2" />
        </svg>
        <span aria-hidden="true"> ▾</span>
      </button>
      {open && (
        <div class="metro-popover" role="dialog" aria-label={L.optionsLabel}>
          <section>
            <h3>
              {L.accents} · {settings.meter}
              {(meter.d === 8 || groupings.length > 1) && ` (${grouping})`}
            </h3>
            <div class="accent-dots" role="group" aria-label={L.accents}>
              {settings.accents.map((level, i) => (
                <Fragment key={i}>
                  {i > 0 && starts.has(i) && meter.d === 8 && <span class="group-gap" aria-hidden="true" />}
                  <button
                    class={`accent-dot level-${level} ${beat === i ? 'now' : ''}`}
                    aria-label={L.accentDot(i + 1, L.levels[level])}
                    title={L.accentDot(i + 1, L.levels[level])}
                    onClick={() => save({ ...settings, accents: settings.accents.map((a, j) => (j === i ? cycleAccent(a) : a)) })}
                  />
                </Fragment>
              ))}
            </div>
            <p class="muted small">{L.accentHint}</p>
          </section>
          {groupings.length > 1 && (
            <section>
              <h3>{L.grouping}</h3>
              <div class="chips">
                {groupings.map((g) => (
                  <button key={g.join('+')} class={g.join('+') === grouping ? 'active' : ''} aria-pressed={g.join('+') === grouping} onClick={() => save(withGrouping(settings, g))}>
                    {g.join('+')}
                  </button>
                ))}
              </div>
            </section>
          )}
          {meter.d === 8 && (
            <section class="row">
              <button class={settings.mainOnly ? 'active' : ''} aria-pressed={settings.mainOnly} onClick={() => save({ ...settings, mainOnly: !settings.mainOnly })}>
                {L.mainOnly}
              </button>
              <span class="muted small">{L.mainOnlyHint(grouping)}</span>
            </section>
          )}
          {meter.d === 4 && (
            <section>
              <h3>{L.subdivision}</h3>
              <div class="chips">
                {SUBDIVISIONS.map((sd) => (
                  <button key={sd} class={settings.subdivision === sd ? 'active' : ''} aria-pressed={settings.subdivision === sd} onClick={() => save({ ...settings, subdivision: sd })}>
                    {L.subdivisions[sd]}
                  </button>
                ))}
              </div>
            </section>
          )}
          <section>
            <h3>{L.sound}</h3>
            <div class="chips">
              {CLICK_SOUNDS.map((snd) => (
                <button
                  key={snd}
                  class={settings.sound === snd ? 'active' : ''}
                  aria-pressed={settings.sound === snd}
                  onClick={() => {
                    save({ ...settings, sound: snd });
                    if (!m.running.value) m.preview(snd);
                  }}
                >
                  {L.sounds[snd]}
                </button>
              ))}
            </div>
          </section>
          <section class="row">
            <h3>{L.volume}</h3>
            <input
              type="range"
              min={0}
              max={100}
              value={settings.volume}
              aria-label={L.volume}
              aria-valuetext={`${settings.volume}%`}
              onChange={(e) => save({ ...settings, volume: Number((e.target as HTMLInputElement).value) })}
            />
          </section>
        </div>
      )}
    </div>
  );
}
