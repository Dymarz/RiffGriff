// Checking a tab bar by bar against its original: which bars are confirmed (stored per song as `checkedBars`,
// 0-based bar indexes, sorted) and where to go next.

/** The list with `bar` marked (on) or unmarked; sorted, no duplicates. */
export function markBar(list: readonly number[], bar: number, on: boolean): number[] {
  const set = new Set(list);
  if (on) set.add(bar);
  else set.delete(bar);
  return [...set].sort((a, b) => a - b);
}

/** Only the bars a score of `total` bars has (the file may have lost bars since). */
export function checkedIn(list: readonly number[] | undefined, total: number): Set<number> {
  return new Set((list ?? []).filter((b) => Number.isInteger(b) && b >= 0 && b < total));
}

/** The first bar after `from` that isn't checked, else the first unchecked one from the start, else null. */
export function nextUnchecked(total: number, checked: ReadonlySet<number>, from: number): number | null {
  for (let i = 1; i <= total; i++) {
    const b = (from + i) % total;
    if (!checked.has(b)) return b;
  }
  return null;
}

/** The first bar in `bars` after `from`, wrapping around; null if there is none. */
export function nextOf(bars: Iterable<number>, from: number): number | null {
  const sorted = [...new Set(bars)].sort((a, b) => a - b);
  return sorted.find((b) => b > from) ?? sorted[0] ?? null;
}
