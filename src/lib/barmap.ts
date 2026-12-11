// Following bars through the editor's bar edits (insert, delete, paste): every bar of an edited file has an id that
// it keeps while it moves, and a revision that goes up when its notes are replaced. Comparing the ids of the saved
// file with those of the edited one tells where the data kept per bar goes when the edit is saved: checked bars,
// practice sections, the last loop.
import type { BarRange, SongEntry } from './library';

export interface BarIds {
  /** One id per bar, in order. */
  ids: number[];
  /** Times a bar's notes were replaced, by id (missing = 0). */
  revs: Record<number, number>;
}

let nextId = 1;

export function startIds(count: number): BarIds {
  return { ids: Array.from({ length: count }, () => nextId++), revs: {} };
}

/** The ids after an edit: `from` gives each new bar's old index (null = new bar), `changed` the replaced bars. */
export function nextIds(prev: BarIds, from: (number | null)[], changed: number[]): BarIds {
  const ids = from.map((i) => (i === null ? nextId++ : prev.ids[i]));
  const revs = { ...prev.revs };
  for (const i of changed) revs[ids[i]] = (revs[ids[i]] ?? 0) + 1;
  return { ids, revs };
}

export interface BarMap {
  /** For each bar of the saved file: its index now, or null if it's gone. */
  to: (number | null)[];
  /** Saved bars (old indexes) whose notes were replaced since. */
  replaced: Set<number>;
}

/** How the saved bars moved, or null if nothing moved and no bar was replaced. */
export function barMap(saved: BarIds, now: BarIds): BarMap | null {
  const at = new Map(now.ids.map((id, i) => [id, i]));
  const to = saved.ids.map((id) => at.get(id) ?? null);
  const replaced = new Set<number>();
  saved.ids.forEach((id, i) => (now.revs[id] ?? 0) !== (saved.revs[id] ?? 0) && replaced.add(i));
  const same = to.length === now.ids.length && to.every((v, i) => v === i);
  return same && replaced.size === 0 ? null : { to, replaced };
}

/** Bar indexes in the edited file of saved bars (gone and, with `dropReplaced`, replaced ones left out). */
export function moveBars(list: readonly number[], map: BarMap, dropReplaced: boolean): number[] {
  const out = list.flatMap((b) => {
    const v = map.to[b];
    return v === null || v === undefined || (dropReplaced && map.replaced.has(b)) ? [] : [v];
  });
  return [...new Set(out)].sort((a, b) => a - b);
}

/** A range of bars after the edit: from its first to its last bar still there (bars put in between belong to it). */
export function moveRange<R extends BarRange>(r: R, map: BarMap): R | null {
  const kept = [];
  for (let b = r.fromBar; b <= r.toBar; b++) {
    const v = map.to[b];
    if (v !== null && v !== undefined) kept.push(v);
  }
  if (!kept.length) return null;
  return { ...r, fromBar: Math.min(...kept), toBar: Math.max(...kept) };
}

/**
 * The song's per-bar data after saving an edit: checked bars (`ticks` if the editor already has them for the new
 * bars), sections (a section whose bars are all gone goes too) and the last loop. `removed` counts the sections.
 */
export function moveSongBars(song: SongEntry, map: BarMap, ticks?: number[]): { patch: Partial<SongEntry>; removed: number } {
  const patch: Partial<SongEntry> = {};
  if (ticks || song.checkedBars) patch.checkedBars = ticks ?? moveBars(song.checkedBars!, map, true);
  let removed = 0;
  if (song.sections) {
    patch.sections = song.sections.flatMap((s) => {
      const m = moveRange(s, map);
      if (!m) removed++;
      return m ? [m] : [];
    });
  }
  const lp = song.lastPractice;
  if (lp?.loop) patch.lastPractice = { ...lp, loop: moveRange(lp.loop, map) };
  return { patch, removed };
}

/** Bar indexes for a list of bar ids (ids no longer there are left out). */
export function indexesOf(ids: readonly number[], now: BarIds): number[] {
  const at = new Map(now.ids.map((id, i) => [id, i]));
  return ids.flatMap((id) => (at.has(id) ? [at.get(id)!] : [])).sort((a, b) => a - b);
}
