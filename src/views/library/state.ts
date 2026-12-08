// Library view state, kept at module level so filter, sort and selection survive switching views.
import { signal } from '@preact/signals';
import { EMPTY_FILTER, type Filter } from '../../lib/library';

// Module-level so the filter survives switching views.
export const filter = signal<Filter>(EMPTY_FILTER);

export const sortKey = signal<'title' | 'artist' | 'status' | 'last'>('title');

export const selected = signal<string | null>(null);

export const managerOpen = signal(false);

export const setF = (patch: Partial<Filter>) => (filter.value = { ...filter.value, ...patch });

/** A tag is either shown or left out, never both. Picking the active state again clears it. */
export function includeTag(tag: string) {
  const f = filter.value;
  setF({ tags: f.tags.includes(tag) ? f.tags.filter((x) => x !== tag) : [...f.tags, tag], exclude: f.exclude.filter((x) => x !== tag) });
}

export function excludeTag(tag: string) {
  const f = filter.value;
  setF({ exclude: f.exclude.includes(tag) ? f.exclude.filter((x) => x !== tag) : [...f.exclude, tag], tags: f.tags.filter((x) => x !== tag) });
}

export function dropFromFilter(tags: string[]) {
  const f = filter.value;
  setF({ tags: f.tags.filter((x) => !tags.includes(x)), exclude: f.exclude.filter((x) => !tags.includes(x)) });
}
