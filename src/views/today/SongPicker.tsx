// Picks songs for the plan or a routine by tag, status and search. On a computer two columns: the library left
// (a click puts a song in), the list right (drag to sort). On a phone: tick several, then add them together.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { byFrequency, displayTitle, formatRelativeDay, STATUSES, statusLabel, tagUsage, type LibraryKey } from '../../lib/library';
import { itemTitle, newItems, orderItems, plannedMinutes, type PlanItem } from '../../lib/plan';
import { lastPlayed } from '../../lib/opened';
import { cycleTag, EMPTY_PICK, pickSongs, type PickFilter } from '../../lib/picker';
import { existingPaths, library } from '../../lib/store';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { Drawer } from '../Drawer';
import { PHONE, useMedia } from '../hooks';
import { useDragSort } from './useDragSort';

/** More rows than this only slow the list down; the search finds the rest. */
const MAX_ROWS = 200;

export type EditItems = (fn: (l: PlanItem[]) => PlanItem[]) => void;

interface Props {
  title: string;
  items: PlanItem[];
  edit: EditItems;
  /** Tag to start with. */
  tag?: string;
  close: () => void;
}

export function SongPicker(props: Props) {
  const phone = useMedia(PHONE);
  const [filter, setFilter] = useState<PickFilter>({ ...EMPTY_PICK, tags: props.tag ? [props.tag] : [] });
  return phone ? <TickPicker {...props} filter={filter} setFilter={setFilter} /> : <ColumnPicker {...props} filter={filter} setFilter={setFilter} />;
}

type PartProps = Props & { filter: PickFilter; setFilter: (f: PickFilter) => void };

function TickPicker({ title, items, edit, close, filter, setFilter }: PartProps) {
  const [ticked, setTicked] = useState<LibraryKey[]>([]);
  const songs = pickSongs(library.value, existingPaths.value, filter);
  const inList = new Set(items.map((i) => i.song));
  const free = songs.filter((p) => !inList.has(p) && !ticked.includes(p));
  const L = t().picker;
  const add = () => {
    edit((l) => [...l, ...newItems(ticked)]);
    showToast(L.added(ticked.length), 'info');
    close();
  };
  return (
    <Drawer label={title} onClose={close} class="sp-drawer">
      <h2>{title}</h2>
      <Filters filter={filter} setFilter={setFilter} count={songs.length}>
        <button class="small" disabled={!free.length} onClick={() => setTicked([...ticked, ...free])}>
          {L.tickAll(free.length)}
        </button>
      </Filters>
      <SongRows
        songs={songs}
        on={(p) => inList.has(p) || ticked.includes(p)}
        locked={(p) => inList.has(p)}
        pick={(p) => setTicked(ticked.includes(p) ? ticked.filter((x) => x !== p) : [...ticked, p])}
      />
      <div class="sp-foot">
        <button class="primary" disabled={!ticked.length} onClick={add}>
          {L.addSongs(ticked.length)}
        </button>
      </div>
    </Drawer>
  );
}

function ColumnPicker({ title, items, edit, close, filter, setFilter }: PartProps) {
  const songs = pickSongs(library.value, existingPaths.value, filter);
  const inList = new Set(items.map((i) => i.song));
  const ids = items.map((i) => i.id);
  const sort = useDragSort(ids, (order) => edit((l) => orderItems(l, order)));
  const lib = library.value;
  const L = t().picker;
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && latest.current();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  // Taking a song out drops its section and time too, so it can be undone.
  const remove = (gone: (i: PlanItem) => boolean, name: string) => {
    const before = items;
    edit((l) => l.filter((i) => !gone(i)));
    showToast(t().today.removed(name), 'info', 8000, { label: t().today.undo, run: () => edit(() => before) });
  };
  return (
    <div class="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div class="modal sp-modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <div class="sp-head">
          <h2>{title}</h2>
          <button class="primary" onClick={close}>
            {t().today.done}
          </button>
        </div>
        <div class="sp-cols">
          <div class="sp-col">
            <Filters filter={filter} setFilter={setFilter} count={songs.length} />
            <SongRows
              songs={songs}
              on={(p) => inList.has(p)}
              pick={(p) => (inList.has(p) ? remove((i) => i.song === p, displayTitle(p, lib.songs[p])) : edit((l) => [...l, ...newItems([p])]))}
            />
          </div>
          <div class="sp-col sp-list">
            <p class="muted small">
              {L.summary(items.length, plannedMinutes(items))}
              {items.length > 1 && ` · ${L.dragHint}`}
            </p>
            {items.length === 0 && <p class="muted">{L.listEmpty}</p>}
            <ol ref={sort.list} class={sort.dragging ? 'sorting' : ''}>
              {orderItems(items, sort.order).map((item) => (
                <li key={item.id} class={sort.dragging === item.id ? 'dragged' : ''} {...sort.row(item.id)}>
                  <Grip title={itemTitle(lib, item)} onKeyDown={sort.gripKey(item.id)} />
                  <span class="sp-name">{itemTitle(lib, item)}</span>
                  <button class="icon" aria-label={t().today.remove(itemTitle(lib, item))} onClick={() => remove((i) => i.id === item.id, itemTitle(lib, item))}>
                    ✕
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Grip({ title, onKeyDown }: { title: string; onKeyDown: (e: KeyboardEvent) => void }) {
  const label = t().picker.move(title);
  return (
    <button class="icon tp-grip" aria-label={label} title={t().picker.dragTitle} onKeyDown={onKeyDown}>
      <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true">
        {[3, 8, 13].map((y) => [2.5, 7.5].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="currentColor" />))}
      </svg>
    </button>
  );
}

function Filters({ filter, setFilter, count, children }: { filter: PickFilter; setFilter: (f: PickFilter) => void; count: number; children?: preact.ComponentChildren }) {
  const L = t().picker;
  const usage = useMemo(() => byFrequency(tagUsage(library.value, existingPaths.value).filter((u) => u.songs > 0)), [library.value, existingPaths.value]);
  const active = filter.tags.length + filter.exclude.length + filter.statuses.length;
  return (
    <div class="sp-filters">
      <input
        type="search"
        value={filter.query}
        placeholder={L.search}
        aria-label={L.search}
        onInput={(e) => setFilter({ ...filter, query: (e.target as HTMLInputElement).value })}
      />
      {usage.length > 0 && (
        <div class="sp-chips sp-tags" role="group" aria-label={t().library.tagFilter}>
          {usage.map(({ tag, songs }) => {
            const state = filter.tags.includes(tag) ? 'inc' : filter.exclude.includes(tag) ? 'exc' : '';
            return (
              <button key={tag} class={state} title={state === 'inc' ? L.tagHide(tag) : state === 'exc' ? L.tagClear(tag) : L.tagOnly(tag)} onClick={() => setFilter(cycleTag(filter, tag))}>
                {state === 'inc' ? '✓ ' : state === 'exc' ? '✕ ' : ''}
                {tag} <span class="n">{songs}</span>
              </button>
            );
          })}
        </div>
      )}
      <div class="sp-chips" role="group" aria-label={t().statusLabel}>
        {STATUSES.map((s) => {
          const on = filter.statuses.includes(s);
          return (
            <button
              key={s}
              class={on ? 'inc' : ''}
              aria-pressed={on}
              onClick={() => setFilter({ ...filter, statuses: on ? filter.statuses.filter((x) => x !== s) : [...filter.statuses, s] })}
            >
              {on ? '✓ ' : ''}
              {statusLabel(s)}
            </button>
          );
        })}
      </div>
      <div class="sp-bar">
        <span class="muted small">{t().plan.labelSongs(count)}</span>
        {children}
        {active > 0 && (
          <button class="small" onClick={() => setFilter({ ...filter, tags: [], exclude: [], statuses: [] })}>
            {L.clear}
          </button>
        )}
        <select value={filter.sort} aria-label={L.sort} onChange={(e) => setFilter({ ...filter, sort: (e.target as HTMLSelectElement).value as PickFilter['sort'] })}>
          <option value="title">{L.byTitle}</option>
          <option value="neglected">{L.byNeglected}</option>
        </select>
      </div>
    </div>
  );
}

function SongRows({ songs, on, locked, pick }: { songs: LibraryKey[]; on: (p: LibraryKey) => boolean; locked?: (p: LibraryKey) => boolean; pick: (p: LibraryKey) => void }) {
  const lib = library.value;
  const last = useMemo(() => lastPlayed(lib), [lib]);
  const L = t().picker;
  return (
    <ul class="sp-songs">
      {songs.slice(0, MAX_ROWS).map((p) => {
        const song = lib.songs[p];
        const picked = on(p);
        const fixed = locked?.(p) ?? false;
        return (
          <li key={p}>
            <button class={picked ? 'on' : ''} aria-pressed={picked} disabled={fixed} onClick={() => pick(p)}>
              <span class={`tp-check ${picked ? 'on' : ''}`} aria-hidden="true">
                {picked ? '✓' : locked ? '' : '+'}
              </span>
              <span class="sp-name">
                <span class="tp-title">{displayTitle(p, song)}</span>
                <span class="tp-detail">{[song.artist, song.tags.join(', ')].filter(Boolean).join(' · ')}</span>
              </span>
              <span class="muted small">{fixed ? L.alreadyIn : formatRelativeDay(last.get(p) ?? null)}</span>
            </button>
          </li>
        );
      })}
      {songs.length === 0 && <li class="muted sp-none">{L.none}</li>}
      {songs.length > MAX_ROWS && <li class="muted sp-none">{L.more(songs.length - MAX_ROWS)}</li>}
    </ul>
  );
}
