import {
  LEARNING_LIMIT,
  STATUSES,
  STATUS_LABEL,
  changeStatus,
  wouldExceedLearning,
  type Status,
} from '../lib/library';
import { library, mutate, showToast } from '../lib/store';

export function setStatus(path: string, status: Status) {
  if (status === 'learning' && wouldExceedLearning(library.value, path)) {
    showToast(
      `You're already learning ${LEARNING_LIMIT} songs. Fewer at a time usually works better, but nothing is blocked.`,
      'warn',
      8000,
    );
  }
  mutate((lib) => changeStatus(lib, path, status));
}

export function StatusSelect({ path, status }: { path: string; status: Status }) {
  return (
    <select
      class={`status status-${status}`}
      value={status}
      aria-label="Status"
      onChange={(e) => setStatus(path, (e.target as HTMLSelectElement).value as Status)}
      onClick={(e) => e.stopPropagation()}
    >
      {STATUSES.map((s) => (
        <option value={s}>{STATUS_LABEL[s]}</option>
      ))}
    </select>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return <span class={`badge status-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function formatClock(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
