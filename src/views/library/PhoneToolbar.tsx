// The library's head on a phone: title, one line with search and "Filter", the active filters as chips.
// File type, status, sorting and tags are in a drawer behind "Filter".
import { useState } from 'preact/hooks';
import { EMPTY_FILTER, STATUSES, fileKindLabel, statusLabel, type FileKind } from '../../lib/library';
import { metadataProgress, scanning } from '../../lib/store';
import { t } from '../../lib/i18n';
import { Drawer } from '../Drawer';
import { excludeTag, filter, includeTag, setF, sortKey } from './state';
import { TagList } from './TagFilter';

const SORTS = ['title', 'artist', 'status', 'last'] as const;

export function PhoneToolbar({ shown, kindCount }: { shown: number; kindCount: (k: FileKind | '') => number }) {
  const [open, setOpen] = useState(false);
  const f = filter.value;
  const L = t().library;
  const active = (f.kind ? 1 : 0) + (f.status ? 1 : 0) + f.tags.length + f.exclude.length;
  const chip = (key: string, label: preact.ComponentChild, onRemove: () => void) => (
    <button key={key} class="tag included" onClick={onRemove} title={L.removeFilter}>
      {label} <span aria-hidden="true">✕</span>
    </button>
  );
  return (
    <div class="phone-lib-head">
      <h1>{t().nav.library}</h1>
      <div class="phone-search">
        <input
          type="search"
          placeholder={L.search}
          aria-label={L.search}
          value={f.query}
          onInput={(e) => setF({ query: (e.target as HTMLInputElement).value })}
        />
        <button class={`filter-button ${active ? 'active' : ''}`} aria-expanded={open} onClick={() => setOpen(true)}>
          <FilterIcon />
          {L.filter}
          {active > 0 && <span class="count">{active}</span>}
        </button>
      </div>
      {active > 0 && (
        <div class="filter-chips">
          {f.kind && chip('kind', fileKindLabel(f.kind), () => setF({ kind: '' }))}
          {f.status && chip('status', statusLabel(f.status), () => setF({ status: '' }))}
          {f.tags.map((tag) => chip(`t:${tag}`, <>✓ {tag}</>, () => includeTag(tag)))}
          {f.exclude.map((tag) =>
            chip(
              `x:${tag}`,
              <>
                <span class="tag-not">{L.not}</span> {tag}
              </>,
              () => excludeTag(tag),
            ),
          )}
          {f.tags.length > 1 && (
            <button class="tag-mode" onClick={() => setF({ tagMode: f.tagMode === 'all' ? 'any' : 'all' })} title={L.tagModeTitle}>
              {f.tagMode === 'all' ? L.tagModeAll : L.tagModeAny}
            </button>
          )}
        </div>
      )}
      {scanning.value && (
        <p class="muted small" role="status">
          {L.scanning}
        </p>
      )}
      {metadataProgress.value && (
        <p class="muted small" role="status">
          {L.readingTitles(metadataProgress.value.done, metadataProgress.value.total)}
        </p>
      )}
      <Drawer label={L.filterTitle} open={open} onClose={() => setOpen(false)} class="filter-drawer">
        <section>
          <h2>{L.fileType}</h2>
          <div class="segmented" role="group" aria-label={L.fileType}>
            {(['', 'tab', 'sheet'] as const).map((k) => (
              <button key={k} class={f.kind === k ? 'active' : ''} aria-pressed={f.kind === k} onClick={() => setF({ kind: k })}>
                {k ? fileKindLabel(k) : L.all}
                <span class="count">{kindCount(k)}</span>
              </button>
            ))}
          </div>
        </section>
        <section>
          <h2>{t().statusLabel}</h2>
          <div class="chips">
            <button class={!f.status ? 'active' : ''} aria-pressed={!f.status} onClick={() => setF({ status: '' })}>
              {L.all}
            </button>
            {STATUSES.map((s) => (
              <button key={s} class={`status-${s} ${f.status === s ? 'active' : ''}`} aria-pressed={f.status === s} onClick={() => setF({ status: s })}>
                <span class="status-dot" aria-hidden="true" />
                {statusLabel(s)}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h2>{L.sortBy}</h2>
          <div class="chips">
            {SORTS.map((k) => (
              <button key={k} class={sortKey.value === k ? 'active' : ''} aria-pressed={sortKey.value === k} onClick={() => (sortKey.value = k)}>
                {L.col[k]}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h2>{L.tagFilter}</h2>
          <TagList onManage={() => setOpen(false)} compact />
        </section>
        <div class="filter-drawer-actions">
          <button disabled={!active && !f.query} onClick={() => (filter.value = EMPTY_FILTER)}>
            {L.clearFilters}
          </button>
          <button class="primary" onClick={() => setOpen(false)}>
            {L.showSongs(shown)}
          </button>
        </div>
      </Drawer>
    </div>
  );
}

function FilterIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  );
}
