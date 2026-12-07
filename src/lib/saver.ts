// Debounced, serialized writing of a value (the library). No DOM, no globals: unit-testable.
//
// "Dirty" means: the current value is not the one last written successfully. So a failed write
// leaves it dirty and the next flush (Save button, leaving the page, the retry timer) tries again,
// whatever happened in between.

export type SaveState = 'saved' | 'pending' | 'saving' | 'error';

export interface SaverOptions<T> {
  /** The current value. */
  get(): T;
  /**
   * Where to write right now; null means there is nowhere to write (no folder open). The write may
   * store a different value (merged with someone else's changes) and return it.
   */
  target(): ((value: T) => Promise<T | void>) | null;
  setState(s: SaveState): void;
  /** Called once per run of failures (not again on each retry). */
  onError(e: unknown): void;
  delayMs: number;
  /** Changes coming in steadily postpone the write at most this long after the first one. */
  maxWaitMs: number;
  /** After a failed write, try again this long after. */
  retryMs: number;
}

export interface Saver<T> {
  /** The value changed: write it after the delay. */
  schedule(): void;
  /** Write now if dirty. Resolves when every write started so far has finished (or failed). */
  flush(): Promise<void>;
  /** The value is what's stored already (e.g. just read from the folder). */
  markSaved(value: T): void;
  /** The current value has not been written yet (or writing it failed). */
  isDirty(): boolean;
  /** Stop the timers (e.g. on closing the folder). */
  cancel(): void;
}

export function createSaver<T>(o: SaverOptions<T>): Saver<T> {
  let saved: T = o.get();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let chain: Promise<void> = Promise.resolve();
  let inFlight = 0;
  let failing = false;
  let pendingSince: number | undefined; // first change not yet handed to a write

  const isDirty = () => o.get() !== saved;

  function flush(): Promise<void> {
    clearTimeout(timer);
    clearTimeout(retry);
    pendingSince = undefined;
    const write = o.target();
    if (!write || !isDirty()) return chain;
    const snapshot = o.get();
    inFlight++;
    o.setState('saving');
    chain = chain
      .then(() => write(snapshot))
      .then(
        (written) => {
          saved = written ?? snapshot;
          failing = false;
        },
        (e) => {
          if (!failing) o.onError(e);
          failing = true;
          retry = setTimeout(() => void flush(), o.retryMs);
        },
      )
      .finally(() => {
        if (--inFlight > 0) return; // a later write is queued and will set the state
        o.setState(failing ? 'error' : isDirty() ? 'pending' : 'saved');
      });
    return chain;
  }

  return {
    schedule() {
      if (inFlight === 0) o.setState(failing ? 'error' : 'pending');
      clearTimeout(timer);
      const now = Date.now();
      pendingSince ??= now;
      const wait = Math.max(0, Math.min(o.delayMs, pendingSince + o.maxWaitMs - now));
      timer = setTimeout(() => void flush(), wait);
    },
    flush,
    markSaved(value) {
      saved = value;
      failing = false;
      clearTimeout(retry);
      if (inFlight === 0) o.setState(isDirty() ? 'pending' : 'saved');
    },
    isDirty,
    cancel() {
      clearTimeout(timer);
      clearTimeout(retry);
    },
  };
}
