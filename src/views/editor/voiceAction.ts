// The second voice: go to the other voice at the same time (to write there), or move the selected note into it.
import type { EditorSession } from '../../lib/editor';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { MAX_VOICES, moveToVoice, sameTimeIn } from '../../lib/voices';

/** `to`: the voice (0-based); default the other one (1 ↔ 2). */
export function voiceAction(s: EditorSession, what: 'switch' | 'move', to?: number) {
  const sel = s.selection.value;
  if (!s.score || !sel) return;
  const target = to ?? (sel.voice + 1) % MAX_VOICES;
  if (target === sel.voice) return;
  if (what === 'switch') {
    s.apply((score, r) => sameTimeIn(score, r, target) ?? false);
    return;
  }
  if (sel.note < 0) return;
  if (!s.apply((score, r) => moveToVoice(score, r, target) ?? false)) showToast(t().editor.voiceBusy(target + 1), 'warn');
}
