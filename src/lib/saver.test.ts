import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaver, type SaveState } from './saver';

function setup(opts: { fail?: () => boolean; noTarget?: boolean } = {}) {
  const env = { value: { n: 0 }, states: [] as SaveState[], writes: [] as number[], errors: 0, open: !opts.noTarget };
  const saver = createSaver({
    get: () => env.value,
    target: () =>
      env.open
        ? async (v) => {
            await Promise.resolve();
            if (opts.fail?.()) throw new Error('locked');
            env.writes.push(v.n);
          }
        : null,
    setState: (s) => env.states.push(s),
    onError: () => env.errors++,
    delayMs: 600,
    maxWaitMs: 3000,
    retryMs: 5000,
  });
  const change = () => {
    env.value = { n: env.value.n + 1 };
    saver.schedule();
  };
  const state = () => env.states[env.states.length - 1];
  return { env, saver, change, state };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createSaver', () => {
  it('writes once after the delay, debounced', async () => {
    const { env, change, state } = setup();
    change();
    change();
    expect(state()).toBe('pending');
    await vi.advanceTimersByTimeAsync(600);
    expect(env.writes).toEqual([2]);
    expect(state()).toBe('saved');
  });

  it('steady changes postpone the write at most maxWaitMs (D9)', async () => {
    const { env, change } = setup();
    for (let i = 0; i < 10; i++) {
      change();
      await vi.advanceTimersByTimeAsync(400); // always inside the 600 ms debounce
    }
    expect(env.writes.length).toBeGreaterThan(0);
    expect(env.writes[0]).toBeLessThanOrEqual(8);
  });

  it('does nothing when the value is what was written last', async () => {
    const { env, saver } = setup();
    await saver.flush();
    expect(env.writes).toEqual([]);
  });

  it('writes again after a failure, on the next flush, even without a new change (D1)', async () => {
    let fail = true;
    const { env, saver, change, state } = setup({ fail: () => fail });
    change();
    await saver.flush();
    expect(state()).toBe('error');
    expect(env.errors).toBe(1);
    expect(saver.isDirty()).toBe(true);
    fail = false;
    await saver.flush(); // e.g. the Save button
    expect(env.writes).toEqual([1]);
    expect(state()).toBe('saved');
  });

  it('retries by itself after a failure and reports the error only once', async () => {
    let failures = 2;
    const { env, saver, change, state } = setup({ fail: () => failures-- > 0 });
    change();
    await saver.flush();
    await vi.advanceTimersByTimeAsync(5000);
    expect(state()).toBe('error');
    expect(env.errors).toBe(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(env.writes).toEqual([1]);
    expect(state()).toBe('saved');
  });

  it('a change during a failing write is written later, not lost', async () => {
    let fail = true;
    const { env, saver, change, state } = setup({ fail: () => fail });
    change();
    const p = saver.flush();
    change(); // while the first write is running
    await p;
    expect(state()).toBe('error');
    fail = false;
    await saver.flush();
    expect(env.writes).toEqual([2]);
    expect(state()).toBe('saved');
  });

  it('serializes writes and ends in "pending" if the value changed meanwhile', async () => {
    const { env, saver, change, state } = setup();
    change();
    const first = saver.flush();
    change();
    await first;
    expect(state()).toBe('pending');
    await saver.flush();
    expect(env.writes).toEqual([1, 2]);
    expect(state()).toBe('saved');
  });

  it('without a target nothing is written and the value stays dirty', async () => {
    const { env, saver, change } = setup({ noTarget: true });
    change();
    await saver.flush();
    expect(env.writes).toEqual([]);
    expect(saver.isDirty()).toBe(true);
  });

  it('a write that stores a merged value marks that one as saved', async () => {
    const env = { value: { n: 1 } as { n: number }, states: [] as SaveState[] };
    const saver = createSaver({
      get: () => env.value,
      target: () => async (v) => {
        const merged = { n: v.n + 100 };
        env.value = merged; // the store adopts the merged library
        return merged;
      },
      setState: (s) => env.states.push(s),
      onError: () => {},
      delayMs: 600,
      maxWaitMs: 3000,
      retryMs: 5000,
    });
    env.value = { n: 2 };
    await saver.flush();
    expect(saver.isDirty()).toBe(false);
    expect(env.states.at(-1)).toBe('saved');
  });

  it('markSaved takes a freshly read value as stored', async () => {
    const { env, saver, state } = setup();
    env.value = { n: 7 };
    saver.markSaved(env.value);
    expect(state()).toBe('saved');
    await saver.flush();
    expect(env.writes).toEqual([]);
  });
});
