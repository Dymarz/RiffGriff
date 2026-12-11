// Whole-bar actions of the editor (keys and the side panel's bar section): copy, cut, paste after the marked bars,
// overwrite, an empty bar before or after, delete. They act on the marked bars, or on the selected note's bar.
import { copyBars, deleteBars, insertClip, insertEmptyBars, overwriteClip } from '../../lib/bars';
import { type EditorSession, barClipboard } from '../../lib/editor';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';

export type BarAction = 'copy' | 'cut' | 'paste' | 'overwrite' | 'deleteBars' | 'barBefore' | 'barAfter';

/** Copy, paste, insert and delete whole bars: the marked ones, or the selected note's bar. */
export function barAction(s: EditorSession, a: BarAction) {
  const L = t().editor;
  const bars = s.marked();
  if (!s.score || !bars) return;
  const clip = barClipboard.value;
  if (a === 'copy' || a === 'cut') {
    barClipboard.value = copyBars(s.score, bars.from, bars.to);
    if (a === 'copy') return showToast(L.bars.copied(bars.to - bars.from + 1));
  }
  if ((a === 'paste' || a === 'overwrite') && !clip) return showToast(L.bars.nothingCopied);
  const ok = s.restructure((score) => {
    switch (a) {
      case 'paste':
        return insertClip(score, bars.to + 1, clip!);
      case 'overwrite':
        return overwriteClip(score, bars.from, clip!);
      case 'barBefore':
        return insertEmptyBars(score, bars.from);
      case 'barAfter':
        return insertEmptyBars(score, bars.to + 1);
      default:
        return deleteBars(score, bars.from, bars.to);
    }
  });
  if (!ok && (a === 'cut' || a === 'deleteBars')) showToast(L.bars.lastBar, 'warn');
}
