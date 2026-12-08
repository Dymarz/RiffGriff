// Size of the notation on a phone (the zoom in the player's drawer), kept per device in localStorage.
// On a computer the score is always shown at 100 %.

export const SCORE_SCALE_KEY = 'riffgriff.phoneScoreScale';
export const SCORE_SCALES = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3];
/** A phone shows more of the score at 80 %, still readable at arm's length. */
export const DEFAULT_PHONE_SCALE = 0.8;

export function loadScoreScale(): number {
  try {
    const v = Number(localStorage.getItem(SCORE_SCALE_KEY));
    return SCORE_SCALES.includes(v) ? v : DEFAULT_PHONE_SCALE;
  } catch {
    return DEFAULT_PHONE_SCALE;
  }
}

export function saveScoreScale(v: number) {
  try {
    localStorage.setItem(SCORE_SCALE_KEY, String(v));
  } catch {
    /* storage unavailable: keep it for this visit only */
  }
}

/** The next zoom step up (+1) or down (-1) from `v`. */
export function stepScale(v: number, dir: 1 | -1): number {
  const i = SCORE_SCALES.indexOf(v);
  const at = i < 0 ? SCORE_SCALES.indexOf(DEFAULT_PHONE_SCALE) : i;
  return SCORE_SCALES[Math.max(0, Math.min(SCORE_SCALES.length - 1, at + dir))];
}
