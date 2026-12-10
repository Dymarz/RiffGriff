// Size of the notation (the zoom on the score), kept per device in localStorage: one value for the
// phone layout, one for a computer, as the same browser may show both (a resized window).

const PHONE = { key: 'riffgriff.phoneScoreScale', scales: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3], fallback: 0.8 };
const DESKTOP = { key: 'riffgriff.desktopScoreScale', scales: [0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75], fallback: 1 };

export const SCORE_SCALE_KEY = PHONE.key;
export const DESKTOP_SCORE_SCALE_KEY = DESKTOP.key;
export const SCORE_SCALES = PHONE.scales;
export const DESKTOP_SCORE_SCALES = DESKTOP.scales;
/** A phone shows more of the score at 80 %, still readable at arm's length. */
export const DEFAULT_PHONE_SCALE = PHONE.fallback;

const of = (phone: boolean) => (phone ? PHONE : DESKTOP);

export function loadScoreScale(phone = true): number {
  const c = of(phone);
  try {
    const v = Number(localStorage.getItem(c.key));
    return c.scales.includes(v) ? v : c.fallback;
  } catch {
    return c.fallback;
  }
}

export function saveScoreScale(v: number, phone = true) {
  try {
    localStorage.setItem(of(phone).key, String(v));
  } catch {
    /* storage unavailable: keep it for this visit only */
  }
}

/** The next zoom step up (+1) or down (-1) from `v`. */
export function stepScale(v: number, dir: 1 | -1, phone = true): number {
  const c = of(phone);
  const i = c.scales.indexOf(v);
  const at = i < 0 ? c.scales.indexOf(c.fallback) : i;
  return c.scales[Math.max(0, Math.min(c.scales.length - 1, at + dir))];
}
