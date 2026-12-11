// Side panel on a computer: its tab row works like a small navbar (sections, notes, key help, fold). Folded,
// it leaves a slim rail at the right edge with the same entries.
import type { ComponentChildren } from 'preact';
import { t } from '../../lib/i18n';
import { useDismiss } from '../hooks';
import { ChordIcon } from '../Logo';

export type PanelTab = 'sections' | 'notes';

export function PanelIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16" />
    </svg>
  );
}

function NotesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
      <path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" />
    </svg>
  );
}

/** "?" button with the loop and keyboard help; also opened with the ? key (`open` is shared). */
export function KeysHelp({ open, setOpen, side }: { open: boolean; setOpen: (on: boolean) => void; side: 'below' | 'left' }) {
  const ref = useDismiss(open, () => setOpen(false));
  const L = t().song;
  return (
    <div class="keys-help" ref={ref}>
      <button class={`icon ${open ? 'active' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)} aria-label={L.keys} title={L.keys}>
        ?
      </button>
      {open && (
        <div class={`keys-popover ${side}`} role="dialog" aria-label={L.keys}>
          {L.help}
        </div>
      )}
    </div>
  );
}

/** The tab row of the open panel, with the help and fold buttons at its end. */
export function PanelNav({ tabs, onFold, keys }: { tabs: ComponentChildren; onFold: () => void; keys: ComponentChildren }) {
  const L = t().song;
  return (
    <div class="panel-nav">
      {tabs}
      <span class="panel-tools">
        {keys}
        <button class="icon" onClick={onFold} aria-label={L.panelHide} title={L.panelHide}>
          <PanelIcon />
        </button>
      </span>
    </div>
  );
}

/** The folded panel: a slim rail; each entry unfolds it at that tab. */
export function PanelRail({
  count,
  hasNotes,
  openAt,
  keys,
}: {
  count: number;
  hasNotes: boolean;
  openAt: (tab: PanelTab) => void;
  keys: ComponentChildren;
}) {
  const L = t().song;
  return (
    <aside class="panel-rail" aria-label={L.panelShow}>
      <button class="icon" onClick={() => openAt('sections')} aria-label={L.panelShow} title={L.panelShow}>
        <PanelIcon />
      </button>
      <button class="icon rail-entry" onClick={() => openAt('sections')} aria-label={L.sections} title={L.sections}>
        <ChordIcon size={18} />
        {count > 0 && <span class="count">{count}</span>}
      </button>
      <button class="icon rail-entry" onClick={() => openAt('notes')} aria-label={L.notes} title={L.notes}>
        <NotesIcon />
        {hasNotes && <span class="dot" aria-hidden="true" />}
      </button>
      <span class="rail-end">{keys}</span>
    </aside>
  );
}
