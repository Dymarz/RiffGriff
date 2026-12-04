// Tempo trainer: raises the tempo step by step after a number of loop repetitions.
// Pure logic, no alphaTab dependency, so it is unit-testable.

export const TEMPO_MIN = 25;
export const TEMPO_MAX = 150;
export const TEMPO_STEP = 5; // step of the +/- buttons and the slider

export function clampTempo(p: number): number {
  return Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(p)));
}

export interface TrainerSettings {
  start: number; // tempo in percent
  target: number; // tempo in percent, >= start
  step: number; // percent added per step
  reps: number; // loop repetitions per tempo
}

export const DEFAULT_TRAINER: TrainerSettings = { start: 60, target: 100, step: 5, reps: 2 };

/** Repairs user input: clamps every value and keeps target >= start. */
export function normalizeTrainer(s: Partial<TrainerSettings> | undefined): TrainerSettings {
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const start = clampTempo(num(s?.start, DEFAULT_TRAINER.start));
  const target = Math.max(start, clampTempo(num(s?.target, DEFAULT_TRAINER.target)));
  const step = Math.min(50, Math.max(1, Math.round(num(s?.step, DEFAULT_TRAINER.step))));
  const reps = Math.min(20, Math.max(1, Math.round(num(s?.reps, DEFAULT_TRAINER.reps))));
  return { start, target, step, reps };
}

export interface LoopResult {
  /** Tempo to switch to, or null to keep the current one. */
  tempo: number | null;
  /** True once the target tempo has been played `reps` times. */
  done: boolean;
}

export class TempoTrainer {
  /** Completed repetitions at the current tempo. */
  repsAtTempo = 0;
  done = false;

  constructor(readonly settings: TrainerSettings) {}

  /**
   * Call after each completed loop. `current` is the tempo the loop was played at;
   * manual tempo changes are respected, the trainer continues from there.
   */
  loopCompleted(current: number): LoopResult {
    if (this.done) return { tempo: null, done: true };
    this.repsAtTempo += 1;
    if (this.repsAtTempo < this.settings.reps) return { tempo: null, done: false };
    this.repsAtTempo = 0;
    if (current >= this.settings.target) {
      this.done = true;
      return { tempo: null, done: true };
    }
    return { tempo: Math.min(this.settings.target, current + this.settings.step), done: false };
  }

  /** 0..1 position of `current` between start and target tempo. */
  progress(current: number): number {
    const { start, target } = this.settings;
    if (target <= start) return current >= target ? 1 : 0;
    return Math.min(1, Math.max(0, (current - start) / (target - start)));
  }
}
