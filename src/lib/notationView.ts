// Which staves a stringed track shows: standard notation and tab, only notation, or only tab.
// One choice per device (localStorage), for all songs. With tab alone, alphaTab draws the rhythm
// (stems, beams, rests) under the fret numbers, so note lengths stay visible.

export const NOTATION_VIEWS = ['both', 'score', 'tab'] as const;
export type NotationView = (typeof NOTATION_VIEWS)[number];
export const NOTATION_VIEW_KEY = 'riffgriff.notationView';

export function loadNotationView(): NotationView {
  try {
    const v = localStorage.getItem(NOTATION_VIEW_KEY);
    return (NOTATION_VIEWS as readonly (string | null)[]).includes(v) ? (v as NotationView) : 'both';
  } catch {
    return 'both';
  }
}

export function saveNotationView(v: NotationView) {
  try {
    localStorage.setItem(NOTATION_VIEW_KEY, v);
  } catch {
    /* storage unavailable: keep it for this visit only */
  }
}

/** Staff visibility for a view. A staff without strings (piano, drums) is left as the file has it. */
export function staffVisibility(view: NotationView): { standard: boolean; tab: boolean } {
  return { standard: view !== 'tab', tab: view !== 'score' };
}
