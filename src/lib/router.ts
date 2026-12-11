// Hash routes: #/today, #/library, #/history, #/settings (#/settings/metronome: at the metronome), #/song/<encoded library key>?section=…&plan=…, #/edit/<encoded key>
// (the notation editor), and the about pages.
import { signal } from '@preact/signals';
import type { LibraryKey } from './library';

export type Route =
  | { name: 'today' }
  | { name: 'library' }
  | { name: 'history' }
  | { name: 'settings'; part?: 'metronome' }
  | { name: 'song'; path: LibraryKey; section?: string; plan?: string }
  | { name: 'edit'; path: LibraryKey }
  | { name: 'info'; page: InfoPage };

/** About pages: on the start screen, and reachable as #/why etc. with a folder open too. */
export const INFO_PAGES = ['why', 'guide', 'imprint', 'privacy'] as const;
export type InfoPage = (typeof INFO_PAGES)[number];

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  if (h.startsWith('song/')) {
    // The path is URI-encoded, so a literal '?' only ever starts the query.
    const [encPath, query = ''] = h.slice(5).split('?');
    const q = new URLSearchParams(query);
    return { name: 'song', path: decodeURIComponent(encPath), section: q.get('section') ?? undefined, plan: q.get('plan') ?? undefined };
  }
  if (h.startsWith('edit/')) return { name: 'edit', path: decodeURIComponent(h.slice(5).split('?')[0]) };
  if (h === 'library') return { name: 'library' };
  if (h === 'history') return { name: 'history' };
  if (h === 'settings') return { name: 'settings' };
  if (h === 'settings/metronome') return { name: 'settings', part: 'metronome' };
  if ((INFO_PAGES as readonly string[]).includes(h)) return { name: 'info', page: h as InfoPage };
  return { name: 'today' };
}

const hasWindow = typeof window !== 'undefined';

/** The current route; follows the address bar. Navigate by setting `location.hash`. */
export const route = signal<Route>(parseHash(hasWindow ? location.hash : ''));
if (hasWindow) window.addEventListener('hashchange', () => (route.value = parseHash(location.hash)));

/** Link to a song, optionally at a section and as an item of today's plan (for its time hint). */
export function songHref(path: LibraryKey, sectionId?: string, planItem?: string): string {
  const q = new URLSearchParams();
  if (sectionId) q.set('section', sectionId);
  if (planItem) q.set('plan', planItem);
  const query = q.toString();
  return `#/song/${encodeURIComponent(path)}${query ? `?${query}` : ''}`;
}

/** Link to the notation editor for a tab file. */
export function editHref(path: LibraryKey): string {
  return `#/edit/${encodeURIComponent(path)}`;
}
