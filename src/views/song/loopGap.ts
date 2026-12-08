// The rest between loop repetitions, kept per device in localStorage.
import { normalizeLoopGap } from '../../lib/mix';

export const LOOP_GAP_KEY = 'riffgriff.loopGap';

/** The rest between loop repetitions is a habit, not a song setting: kept per device. */
export function loadLoopGap() {
  try {
    return normalizeLoopGap(Number(localStorage.getItem(LOOP_GAP_KEY)));
  } catch {
    return 0;
  }
}

export function saveLoopGap(g: number) {
  try {
    if (g) localStorage.setItem(LOOP_GAP_KEY, String(g));
    else localStorage.removeItem(LOOP_GAP_KEY);
  } catch {
    /* storage unavailable: keep it for this visit only */
  }
}
