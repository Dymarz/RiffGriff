// Changes to the library that several views make, so each lives in one place. They go through `mutate`.
import { changeStatus, LEARNING_LIMIT, updateSong, upsertSession, wouldExceedLearning, type LibraryKey, type SongEntry, type Status } from './library';
import { planOf, withPlan, type Plan } from './plan';
import type { Section } from './sections';
import type { PracticeTimer } from './practice';
import { library, mutate } from './store';
import { showToast } from './toast';
import { t } from './i18n';

/** Changes fields of an entry (nothing is written if they already have these values). */
export function patchSong(path: LibraryKey, patch: Partial<SongEntry>): void {
  mutate((lib) => updateSong(lib, path, patch));
}

/** Sets the status (with its log); hints at the soft limit when too many songs are "learning". */
export function setStatus(path: LibraryKey, status: Status): void {
  if (status === 'learning' && wouldExceedLearning(library.value, path)) {
    showToast(t().learningLimit(LEARNING_LIMIT), 'warn', 8000);
  }
  mutate((lib) => changeStatus(lib, path, status));
}

export function setSections(path: LibraryKey, fn: (list: Section[]) => Section[]): void {
  mutate((lib) => {
    const song = lib.songs[path];
    if (!song) return lib;
    return updateSong(lib, path, { sections: fn(song.sections ?? []) });
  });
}

/** Puts the timer's sessions (if the visit counts already) into the library. */
export function recordSessions(timer: PracticeTimer): void {
  const list = timer.sessions();
  if (list.length) mutate((lib) => list.reduce(upsertSession, lib));
}

export function updatePlan(fn: (p: Plan) => Plan): void {
  mutate((lib) => withPlan(lib, fn));
}

/** Changes the plan and offers to undo it for a few seconds (for changes that throw something away). */
export function updatePlanUndoable(text: string, fn: (p: Plan) => Plan): void {
  const before = planOf(library.value);
  updatePlan(fn);
  showToast(text, 'info', 8000, { label: t().today.undo, run: () => updatePlan(() => before) });
}
