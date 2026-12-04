import { describe, expect, it } from 'vitest';
import { TempoTrainer, clampTempo, normalizeTrainer } from './trainer';

describe('normalizeTrainer', () => {
  it('fills defaults', () => {
    expect(normalizeTrainer(undefined)).toEqual({ start: 60, target: 100, step: 5, reps: 2 });
  });

  it('clamps values and keeps target >= start', () => {
    expect(normalizeTrainer({ start: 10, target: 500, step: 0, reps: 99 })).toEqual({
      start: 25,
      target: 150,
      step: 1,
      reps: 20,
    });
    expect(normalizeTrainer({ start: 90, target: 70 })).toMatchObject({ start: 90, target: 90 });
    expect(normalizeTrainer({ start: NaN })).toMatchObject({ start: 60 });
  });
});

describe('clampTempo', () => {
  it('rounds to whole percent within range', () => {
    expect(clampTempo(62.6)).toBe(63);
    expect(clampTempo(0)).toBe(25);
    expect(clampTempo(200)).toBe(150);
  });
});

describe('TempoTrainer', () => {
  it('steps up after the configured repetitions and finishes at the target', () => {
    const t = new TempoTrainer({ start: 60, target: 70, step: 5, reps: 2 });
    expect(t.loopCompleted(60)).toEqual({ tempo: null, done: false });
    expect(t.loopCompleted(60)).toEqual({ tempo: 65, done: false });
    expect(t.loopCompleted(65)).toEqual({ tempo: null, done: false });
    expect(t.loopCompleted(65)).toEqual({ tempo: 70, done: false });
    expect(t.loopCompleted(70)).toEqual({ tempo: null, done: false });
    expect(t.loopCompleted(70)).toEqual({ tempo: null, done: true });
    expect(t.done).toBe(true);
    expect(t.loopCompleted(70)).toEqual({ tempo: null, done: true });
  });

  it('does not overshoot the target', () => {
    const t = new TempoTrainer({ start: 60, target: 68, step: 5, reps: 1 });
    expect(t.loopCompleted(65).tempo).toBe(68);
  });

  it('continues from a manually changed tempo', () => {
    const t = new TempoTrainer({ start: 60, target: 100, step: 5, reps: 1 });
    expect(t.loopCompleted(80).tempo).toBe(85);
  });

  it('reports progress between start and target', () => {
    const t = new TempoTrainer({ start: 60, target: 100, step: 5, reps: 1 });
    expect(t.progress(60)).toBe(0);
    expect(t.progress(80)).toBe(0.5);
    expect(t.progress(120)).toBe(1);
  });
});
