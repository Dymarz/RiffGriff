// The tag filter popover: ✓ shows only songs with a tag, ✕ hides them.
import { useState } from 'preact/hooks';
import { byFrequency, tagUsage } from '../../lib/library';
import { existingPaths, library } from '../../lib/store';
import { useDismiss } from '../hooks';
import { t } from '../../lib/i18n';
import { excludeTag, filter, includeTag, managerOpen, setF } from './state';

/** One button with a list of all tags, most used first: ✓ shows only songs with the tag, ✕ hides them. */
export function TagFilter() {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const f = filter.value;
  const L = t().library;
  const active = f.tags.length + f.exclude.length;
  return (
    <div class="tag-filter" ref={ref}>
      <button class={active ? 'active' : ''} onClick={() => setOpen(!open)} aria-expanded={open} title={L.tagFilterTitle}>
        {L.tagFilter}
        {active > 0 && <span class="count">{active}</span>} ▾
      </button>
      {open && (
        <div class="tag-popover" role="dialog" aria-label={L.tagFilterTitle}>
          <TagList onManage={() => setOpen(false)} autoFocus />
        </div>
      )}
    </div>
  );
}

/** Search, the tags with ✓ / ✕, clear and "Manage tags…" (in the popover above, and in the phone's filter drawer). */
export function TagList({ onManage, autoFocus = false, compact = false }: { onManage: () => void; autoFocus?: boolean; /** No tag search for a few tags. */ compact?: boolean }) {
  const [query, setQuery] = useState('');
  const f = filter.value;
  const L = t().library;
  const usage = byFrequency(tagUsage(library.value, existingPaths.value).filter((u) => u.songs > 0));
  const q = query.trim().toLowerCase();
  const shown = q ? usage.filter((u) => u.tag.toLowerCase().includes(q)) : usage;
  const active = f.tags.length + f.exclude.length;
  return (
    <>
      {(!compact || usage.length > 8) && (
        <input
          type="search"
          placeholder={L.findTag}
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          autoFocus={autoFocus}
        />
      )}
      <ul class="tag-list">
        {shown.map(({ tag, songs }) => {
          const inc = f.tags.includes(tag);
          const exc = f.exclude.includes(tag);
          return (
            <li key={tag} class={inc ? 'inc' : exc ? 'exc' : ''}>
              <span class="tag-name">{tag}</span>
              <span class="muted small">{songs}</span>
              <button class={`tri inc ${inc ? 'on' : ''}`} aria-pressed={inc} onClick={() => includeTag(tag)} title={L.onlyWith(tag)}>
                ✓
              </button>
              <button class={`tri exc ${exc ? 'on' : ''}`} aria-pressed={exc} onClick={() => excludeTag(tag)} title={L.hideWith(tag)}>
                ✕
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li class="muted">{L.noTags}</li>}
      </ul>
      <div class="tag-popover-actions">
        <button disabled={!active} onClick={() => setF({ tags: [], exclude: [] })}>
          {L.clearTags}
        </button>
        <button
          onClick={() => {
            onManage();
            managerOpen.value = true;
            requestAnimationFrame(() => document.querySelector('.tag-manager')?.scrollIntoView({ behavior: 'smooth' }));
          }}
        >
          {L.manageTags}
        </button>
      </div>
    </>
  );
}
