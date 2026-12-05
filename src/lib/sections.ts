// Song sections: named bar ranges with their own practice progress. Pure, unit-tested.
import type { BarRange } from './library';

export const SECTION_STATUSES = ['new', 'learning', 'mastered'] as const;
export type SectionStatus = (typeof SECTION_STATUSES)[number];

export const SECTION_STATUS_LABEL: Record<SectionStatus, string> = {
  new: 'New',
  learning: 'Learning',
  mastered: 'Mastered',
};

export interface Section {
  id: string;
  name: string;
  fromBar: number; // 0-based, inclusive
  toBar: number;
  status: SectionStatus;
  targetTempo?: number; // percent
  bestTempo?: number; // highest tempo of a completed repetition
  lastTempo?: number; // tempo of the last completed repetition
  lastPracticed?: string; // local ISO date-time
  [unknown: string]: unknown;
}

export function newSectionId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Repairs sections read from library.json; drops entries that are not usable. */
export function normalizeSections(raw: unknown): Section[] {
  if (!Array.isArray(raw)) return [];
  const out: Section[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') continue;
    const from = Number(r.fromBar);
    const to = Number(r.toBar);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from) continue;
    out.push({
      ...r,
      id: typeof r.id === 'string' && r.id ? r.id : newSectionId(),
      name: typeof r.name === 'string' ? r.name : '',
      fromBar: from,
      toBar: to,
      status: SECTION_STATUSES.includes(r.status as SectionStatus) ? (r.status as SectionStatus) : 'new',
    });
  }
  return sortSections(out);
}

export function sortSections(list: Section[]): Section[] {
  return [...list].sort((a, b) => a.fromBar - b.fromBar || a.toBar - b.toBar);
}

export function sectionLabel(s: Section): string {
  return s.name.trim() || barsLabel(s);
}

export function barsLabel(r: BarRange): string {
  return r.fromBar === r.toBar ? `Bar ${r.fromBar + 1}` : `Bars ${r.fromBar + 1}–${r.toBar + 1}`;
}

export function addSection(list: Section[], range: BarRange, name = ''): Section[] {
  const s: Section = { id: newSectionId(), name, fromBar: range.fromBar, toBar: range.toBar, status: 'new' };
  return sortSections([...list, s]);
}

export function updateSection(list: Section[], id: string, patch: Partial<Section>): Section[] {
  return sortSections(list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
}

export function removeSection(list: Section[], id: string): Section[] {
  return list.filter((s) => s.id !== id);
}

/**
 * Builds sections from score markers (Guitar Pro "sections"). Each marker starts a
 * section that runs until the bar before the next marker, or the end of the song.
 */
export function sectionsFromMarkers(markers: { bar: number; name: string }[], barCount: number): Section[] {
  const sorted = [...markers].filter((m) => m.bar >= 0 && m.bar < barCount).sort((a, b) => a.bar - b.bar);
  return sorted.map((m, i) => ({
    id: newSectionId(),
    name: m.name.trim(),
    fromBar: m.bar,
    toBar: i + 1 < sorted.length ? sorted[i + 1].bar - 1 : barCount - 1,
    status: 'new' as const,
  }));
}

export function contains(outer: BarRange, inner: BarRange): boolean {
  return outer.fromBar <= inner.fromBar && outer.toBar >= inner.toBar;
}

/** Ids of the sections fully covered by `loop` (one section, or several chained). */
export function sectionsInLoop(list: Section[], loop: BarRange | null): string[] {
  if (!loop) return [];
  return list.filter((s) => contains(loop, s)).map((s) => s.id);
}

/**
 * Credits a completed loop repetition to every section it fully covers: records
 * tempo and time, and moves "new" sections to "learning".
 */
export function creditLoop(list: Section[], loop: BarRange, tempo: number, now: string): Section[] {
  let changed = false;
  const next = list.map((s) => {
    if (!contains(loop, s)) return s;
    changed = true;
    return {
      ...s,
      status: s.status === 'new' ? ('learning' as const) : s.status,
      bestTempo: Math.max(s.bestTempo ?? 0, tempo),
      lastTempo: tempo,
      lastPracticed: now,
    };
  });
  return changed ? next : list;
}

export function targetReached(s: Section): boolean {
  return s.targetTempo !== undefined && (s.bestTempo ?? 0) >= s.targetTempo;
}

/**
 * The section to practice next: not mastered; sections that already reached their
 * target tempo come last (they are candidates for "mastered"); "learning" before
 * "new"; then least recently practiced first (never practiced first), then song order.
 */
export function nextSection(list: Section[]): Section | null {
  const rank: Record<SectionStatus, number> = { learning: 0, new: 1, mastered: 2 };
  const open = list.filter((s) => s.status !== 'mastered');
  if (!open.length) return null;
  return [...open].sort(
    (a, b) =>
      Number(targetReached(a)) - Number(targetReached(b)) ||
      rank[a.status] - rank[b.status] ||
      (a.lastPracticed ?? '').localeCompare(b.lastPracticed ?? '') ||
      a.fromBar - b.fromBar,
  )[0];
}

export function masteredCount(list: Section[]): number {
  return list.filter((s) => s.status === 'mastered').length;
}

/** The loop that chains `range` with an existing loop (smallest range covering both). */
export function chain(loop: BarRange | null, range: BarRange): BarRange {
  if (!loop) return { fromBar: range.fromBar, toBar: range.toBar };
  return { fromBar: Math.min(loop.fromBar, range.fromBar), toBar: Math.max(loop.toBar, range.toBar) };
}
