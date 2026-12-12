// How long the steps of opening a folder took, shown in the settings: folder access can be slow (Android), and
// only a look at the device itself tells which step it is. Kept in memory for the last opening, nothing is stored.
import { signal } from '@preact/signals';

export interface OpenTimes {
  /** Asking the browser for access, in ms (includes the time its question stays open). */
  access?: number;
  /** Reading library.json. */
  library?: number;
  /** Going through the folder and its subfolders. */
  scan?: number;
  /** Files the scan found. */
  files?: number;
  /** From the click (or the picked folder) until the app showed. */
  ready?: number;
  /** The app showed the file list of the last visit; the scan ran afterwards. */
  fromLast?: boolean;
  /** Reading titles from tab files, and how many. */
  titles?: number;
  titleCount?: number;
}

export const openTimes = signal<OpenTimes>({});
let startedAt: number | null = null;

/** A folder is being opened: forget the last one's times. */
export function startOpenTimes(): void {
  startedAt = performance.now();
  openTimes.value = {};
}

export function noteTimes(patch: OpenTimes): void {
  openTimes.value = { ...openTimes.peek(), ...patch };
}

/** The app shows the folder now. */
export function noteReady(fromLast: boolean): void {
  noteTimes({ fromLast, ...(startedAt === null ? {} : { ready: performance.now() - startedAt }) });
  startedAt = null;
}

/** Runs `fn` and notes how long it took. */
export async function timed<T>(step: 'access' | 'library' | 'scan', fn: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await fn();
  } finally {
    noteTimes({ [step]: performance.now() - start });
  }
}
