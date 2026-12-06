// Metronome in the sheet music view: on/off, BPM, beats per bar, tap tempo. Settings per piece.
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { Metronome } from '../lib/click';
import { updateSong } from '../lib/library';
import { BEAT_CHOICES, BPM_MAX, BPM_MIN, clampBpm, currentTaps, normalizeMetronome, tapTempo } from '../lib/metronome';
import { library, mutate } from '../lib/store';

/** `onStart` runs when the metronome is switched on (the view starts its practice timer then). */
export function SheetMetronome({ path, onStart }: { path: string; onStart: () => void }) {
  const settings = normalizeMetronome(library.value.songs[path]?.metronome);
  const m = useMemo(() => new Metronome(settings.bpm, settings.beats), [path]);
  const taps = useRef<number[]>([]);

  useEffect(() => () => m.destroy(), [m]);
  useEffect(() => m.set(settings.bpm, settings.beats), [m, settings.bpm, settings.beats]);

  const save = (patch: Partial<typeof settings>) =>
    mutate((lib) => (lib.songs[path] ? updateSong(lib, path, { metronome: normalizeMetronome({ ...settings, ...patch }) }) : lib));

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
    if (bpm) save({ bpm });
  };

  const on = m.running.value;
  const beat = m.beat.value;
  return (
    <div class="group sheet-metronome">
      <button class={on ? 'active' : ''} aria-pressed={on} onClick={toggle} title="Metronome on/off (M)">
        <span class={`beat-led ${beat >= 0 ? (beat === 0 && settings.beats > 1 ? 'accent' : 'on') : ''}`} key={m.pulse.value} aria-hidden="true" />
        Metronome
      </button>
      <button class="icon" onClick={() => save({ bpm: settings.bpm - 1 })} aria-label="Slower" title="Slower">
        −
      </button>
      <label class="inline bpm">
        <input
          type="number"
          min={BPM_MIN}
          max={BPM_MAX}
          value={settings.bpm}
          aria-label="Beats per minute"
          onChange={(e) => save({ bpm: clampBpm(Number((e.target as HTMLInputElement).value) || settings.bpm) })}
        />
        <span class="muted">BPM</span>
      </label>
      <button class="icon" onClick={() => save({ bpm: settings.bpm + 1 })} aria-label="Faster" title="Faster">
        +
      </button>
      <select value={settings.beats} aria-label="Beats per bar" title="Beats per bar; the first one is accented" onChange={(e) => save({ beats: Number((e.target as HTMLSelectElement).value) })}>
        {BEAT_CHOICES.map((b) => (
          <option key={b} value={b}>
            {b === 1 ? 'No accent' : `${b} per bar`}
          </option>
        ))}
      </select>
      <button onClick={tap} title="Tap the beat a few times to set the tempo">
        Tap
      </button>
    </div>
  );
}
