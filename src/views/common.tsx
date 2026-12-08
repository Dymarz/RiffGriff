import { STATUSES, statusLabel, type Status } from '../lib/library';
import { setStatus } from '../lib/actions';
import { t } from '../lib/i18n';

export function StatusSelect({ path, status }: { path: string; status: Status }) {
  return (
    <select
      class={`status status-${status}`}
      value={status}
      aria-label={t().statusLabel}
      onChange={(e) => setStatus(path, (e.target as HTMLSelectElement).value as Status)}
      onClick={(e) => e.stopPropagation()}
    >
      {STATUSES.map((s) => (
        <option value={s}>{statusLabel(s)}</option>
      ))}
    </select>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return <span class={`badge status-${status}`}>{statusLabel(status)}</span>;
}

export function formatClock(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
