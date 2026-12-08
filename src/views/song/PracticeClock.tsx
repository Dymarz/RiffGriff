// The practice time of this visit, in the song head (key T).
import { useEffect, useState } from 'preact/hooks';
import type { TabPlayer } from '../../lib/player';
import type { PracticeTimer } from '../../lib/practice';
import { formatClock } from '../common';
import { t } from '../../lib/i18n';

/**
 * Practice time of this visit. Counts while the tab plays; started by hand it also counts without
 * playback, e.g. when you play along from the tab without pressing Play.
 */
export function PracticeClock({ p, manual, timer }: { p: TabPlayer; manual: { value: boolean }; timer: PracticeTimer }) {
  const [, tick] = useState(0);
  const on = manual.value;
  const counting = on || p.active.value;
  useEffect(() => {
    if (!counting) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [counting]);
  const seconds = timer.seconds;
  const L = t().song;
  const title = on ? L.timerOnTitle : L.timerOffTitle;
  return (
    <button
      class={`practice-timer compact ${on ? 'running' : counting ? 'counting' : ''}`}
      aria-pressed={on}
      onClick={(e) => {
        manual.value = !manual.value;
        (e.currentTarget as HTMLButtonElement).blur();
      }}
      title={title}
    >
      <span class="timer-icon" aria-hidden="true">
        {on ? '❚❚' : '▶'}
      </span>
      {on ? L.timerOn : L.timer}
      <span class="timer-time">{formatClock(seconds)}</span>
    </button>
  );
}
