import { useEffect, useRef, useState } from 'preact/hooks';
import { updateSong } from '../lib/library';
import type { TabPlayer } from '../lib/player';
import { library, mutate } from '../lib/store';
import { TEMPO_MAX, TEMPO_MIN, TempoTrainer, normalizeTrainer, type TrainerSettings } from '../lib/trainer';

/**
 * Tempo trainer: plays the loop, and after every `reps` repetitions raises the
 * tempo by `step` until `target` is reached. Settings are stored per song.
 */
export function TrainerPanel({ p, path }: { p: TabPlayer; path: string }) {
  const [settings, setSettings] = useState<TrainerSettings>(() =>
    normalizeTrainer(library.value.songs[path]?.trainer),
  );
  const trainerRef = useRef<TempoTrainer | null>(null);
  const [running, setRunning] = useState(false);
  const [reps, setReps] = useState(0);
  const [done, setDone] = useState(false);

  // Count finished loop repetitions while the trainer runs.
  useEffect(() => {
    let first = true;
    return p.loopCount.subscribe(() => {
      if (first) return void (first = false); // subscribe() fires once immediately
      const t = trainerRef.current;
      if (!t) return;
      const result = t.loopCompleted(p.tempo.peek());
      if (result.tempo !== null) p.setTempo(result.tempo);
      setReps(t.repsAtTempo);
      if (result.done) {
        setDone(true);
        setRunning(false);
        trainerRef.current = null;
      }
    });
  }, [p]);

  const update = (patch: Partial<TrainerSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const field = (key: keyof TrainerSettings) => (e: Event) => {
    const v = Number((e.target as HTMLInputElement).value);
    // Commit normalized values on change so the inputs never show nonsense.
    setSettings((s) => normalizeTrainer({ ...s, [key]: v }));
  };

  function start() {
    const s = normalizeTrainer(settings);
    setSettings(s);
    mutate((lib) => updateSong(lib, path, { trainer: s }));
    if (!p.loop.value) p.loopWholeSong();
    else p.setLoopEnabled(true); // also jumps to the loop start
    p.setTempo(s.start);
    trainerRef.current = new TempoTrainer(s);
    setReps(0);
    setDone(false);
    setRunning(true);
    if (!p.playing.value) p.playPause();
  }

  function stop() {
    trainerRef.current = null;
    setRunning(false);
  }

  const tempo = p.tempo.value;
  const progress = new TempoTrainer(settings).progress(tempo);
  const loopLabel = p.loop.value
    ? `bars ${p.loop.value.fromBar + 1}–${p.loop.value.toBar + 1}`
    : 'the whole song (no loop set)';

  return (
    <div class="trainer" role="group" aria-label="Tempo trainer">
      <span class="trainer-title">Tempo trainer</span>
      <label class="inline">
        From
        <input
          type="number"
          min={TEMPO_MIN}
          max={TEMPO_MAX}
          value={settings.start}
          disabled={running}
          onInput={(e) => update({ start: Number((e.target as HTMLInputElement).value) })}
          onChange={field('start')}
        />
        %
      </label>
      <label class="inline">
        to
        <input
          type="number"
          min={TEMPO_MIN}
          max={TEMPO_MAX}
          value={settings.target}
          disabled={running}
          onInput={(e) => update({ target: Number((e.target as HTMLInputElement).value) })}
          onChange={field('target')}
        />
        %
      </label>
      <label class="inline">
        +
        <input
          type="number"
          min={1}
          max={50}
          value={settings.step}
          disabled={running}
          onInput={(e) => update({ step: Number((e.target as HTMLInputElement).value) })}
          onChange={field('step')}
        />
        % every
      </label>
      <label class="inline">
        <input
          type="number"
          min={1}
          max={20}
          value={settings.reps}
          disabled={running}
          onInput={(e) => update({ reps: Number((e.target as HTMLInputElement).value) })}
          onChange={field('reps')}
        />
        {settings.reps === 1 ? 'loop' : 'loops'}
      </label>

      {running ? (
        <button class="active" onClick={stop}>
          Stop trainer
        </button>
      ) : (
        <button class="primary" disabled={!p.ready.value} onClick={start} title={`Loops ${loopLabel}`}>
          Start trainer
        </button>
      )}

      <div class="trainer-status">
        <div
          class="progress"
          role="progressbar"
          aria-valuemin={settings.start}
          aria-valuemax={settings.target}
          aria-valuenow={tempo}
        >
          <div style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <span class="small">
          {running
            ? `Repetition ${reps + 1} of ${settings.reps} at ${tempo}%`
            : done
              ? `Target reached: ${tempo}%`
              : `Loops ${loopLabel}`}
        </span>
      </div>
    </div>
  );
}
