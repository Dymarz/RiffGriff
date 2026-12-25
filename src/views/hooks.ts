// Hooks shared by several views.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { PracticeTimer } from '../lib/practice';
import { keepSession, mutate } from '../lib/store';
import { recordSessions } from '../lib/actions';
import { shortcutKey } from '../lib/shortcuts';
import { todayKey, type LibraryKey } from '../lib/library';
import { markOpened, OPEN_SECONDS } from '../lib/opened';

/**
 * Phones: the app uses its phone layout (bottom tab bar, player bar, drawers) below 700 px width, and on a
 * touch screen less than 500 px high (a phone turned sideways). CSS uses the same query; keep them in step.
 */
export const PHONE = '(max-width: 700px), (max-height: 500px) and (pointer: coarse)';

/** Whether a media query matches, updated when it changes. */
export function useMedia(query: string): boolean {
  const media = useMemo(() => window.matchMedia(query), [query]);
  const [matches, setMatches] = useState(media.matches);
  useEffect(() => {
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [media]);
  return matches;
}

/**
 * Single-key shortcuts while the view is shown: key (lower case, or a name like 'ArrowLeft', see
 * `shortcutKey`) → action. Pass null to have none for now. The latest actions are used, so they may
 * read the current state.
 */
export function useShortcuts(actions: Record<string, () => void> | null): void {
  const latest = useRef(actions);
  latest.current = actions;
  const on = actions !== null;
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      const k = shortcutKey(e);
      const run = k === null ? undefined : latest.current?.[k];
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [on]);
}

/**
 * Closes a popover on a click outside of it or on Escape, while it is open. Returns the ref for the
 * element that holds the button and the popover.
 */
export function useDismiss<T extends HTMLElement = HTMLDivElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && latest.current();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && latest.current();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);
  return ref;
}

/**
 * The practice timer of this visit of `path`. Its sessions go into the library once a minute, when the
 * page is hidden, before the folder is closed and when the visit ends (leaving the song, or a value in
 * `newVisitOn` changes, which starts a new visit with a new timer).
 */
export function usePracticeTimer(path: LibraryKey, ...newVisitOn: unknown[]): PracticeTimer {
  const timer = useMemo(() => new PracticeTimer(path), [path, ...newVisitOn]);
  useEffect(() => {
    const endSession = keepSession(() => recordSessions(timer));
    return () => {
      timer.setPlaying(false, 0);
      endSession();
    };
  }, [timer]);
  useNoteOpened(path);
  return timer;
}

/** Notes the day once the song has been open in a visible window for a while, timer or not. */
function useNoteOpened(path: LibraryKey): void {
  useEffect(() => {
    const STEP = 5;
    let seconds = 0;
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible' || (seconds += STEP) < OPEN_SECONDS) return;
      clearInterval(id);
      mutate((lib) => markOpened(lib, path, todayKey()));
    }, STEP * 1000);
    return () => clearInterval(id);
  }, [path]);
}

/** Size of an element, kept up to date. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}
