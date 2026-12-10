import type { TabPlayer } from '../lib/player';
import {
  SECTION_STATUSES,
  sectionStatusLabel,
  addSection,
  barsLabel,
  chain,
  followingRange,
  removeSection,
  sectionLabel,
  sectionsFromMarkers,
  sectionsInLoop,
  targetReached,
  updateSection,
  type Section,
  type SectionStatus,
} from '../lib/sections';
import { TEMPO_MAX, TEMPO_MIN } from '../lib/trainer';
import { ChordIcon } from './Logo';
import { setSections } from '../lib/actions';
import { t } from '../lib/i18n';

/** Loops a section and brings it into view; Shift chains it with the current loop. */
export function playSection(p: TabPlayer, s: Section, shift: boolean) {
  if (shift) {
    p.setLoop(chain(p.loopEnabled.value ? p.loop.value : null, s));
    return;
  }
  p.setLoop(s);
  p.revealBar(s.fromBar);
  if (s.lastTempo) p.setTempo(s.lastTempo);
}

function tempoText(s: Section): string {
  if (s.cleanTempo === undefined) return s.targetTempo ? `→ ${s.targetTempo}%` : '';
  return s.targetTempo ? `✓${s.cleanTempo}/${s.targetTempo}%` : `✓${s.cleanTempo}%`;
}

/**
 * Quick access above the score: one chip per section. The last chip of the running loop carries a small ✓ to
 * confirm that you just played the loop cleanly at the current tempo (`onClean`; null on a phone, where ✓ Clean
 * is in the drawer). Only shown when the song has sections; ✓ Clean is also key C.
 */
export function SectionBar({ p, sections, onClean }: { p: TabPlayer; sections: Section[]; onClean: (() => void) | null }) {
  const loop = p.loopEnabled.value ? p.loop.value : null;
  const active = new Set(sectionsInLoop(sections, loop));
  // ✓ Clean goes on the last chip of the loop (a chained loop covers several).
  const lastActive = [...sections].reverse().find((s) => active.has(s.id))?.id;
  const L = t().sections;
  return (
    <div class="section-bar" role="toolbar" aria-label={L.label}>
      {sections.map((s) => {
        const chip = (
          <button
            key={s.id}
            class={`chip sec-${s.status} ${active.has(s.id) ? 'active' : ''}`}
            title={L.chipTitle(barsLabel(s), sectionStatusLabel(s.status))}
            onClick={(e) => playSection(p, s, e.shiftKey)}
          >
            <span class="dot" aria-hidden="true" />
            <span class="chip-name">{sectionLabel(s)}</span>
            {tempoText(s) && <span class={`chip-tempo ${targetReached(s) ? 'reached' : ''}`}>{tempoText(s)}</span>}
          </button>
        );
        if (!onClean || s.id !== lastActive) return chip;
        return (
          <span key={s.id} class="chip-with-clean">
            {chip}
            <button
              class="chip-clean"
              onClick={(e) => {
                onClean();
                (e.currentTarget as HTMLButtonElement).blur();
              }}
              title={L.cleanTitle(p.tempo.value)}
              aria-label={L.cleanAt(p.tempo.value)}
            >
              ✓
            </button>
          </span>
        );
      })}
    </div>
  );
}

/** Side panel to create and edit sections. */
export function SectionsPanel({ p, path, sections }: { p: TabPlayer; path: string; sections: Section[] }) {
  const loop = p.loop.value;
  const bars = p.barCount.value;
  const markers = p.markers.value;
  const active = new Set(sectionsInLoop(sections, p.loopEnabled.value ? loop : null));

  const bar = (e: Event) => Math.min(bars, Math.max(1, Number((e.target as HTMLInputElement).value) || 1)) - 1;
  const set = (id: string, patch: Partial<Section>) => setSections(path, (l) => updateSection(l, id, patch));
  const L = t().sections;
  const exists = !!loop && sections.some((s) => s.fromBar === loop.fromBar && s.toBar === loop.toBar);

  return (
    <div class="sections-panel">
      <div class="sections-actions">
        <button
          class="primary"
          disabled={!loop || exists}
          title={!loop ? t().song.selectBarsFirst : exists ? L.exists(barsLabel(loop)) : L.addTitle(barsLabel(loop))}
          onClick={() => {
            if (!loop) return;
            // Ready for the next one: the loop moves on to the bars right behind, just as many.
            const next = followingRange(loop, bars);
            setSections(path, (l) => addSection(l, loop));
            if (next) p.setLoop(next);
          }}
        >
          {L.add}
        </button>
        {sections.length === 0 && markers.length > 0 && (
          <button onClick={() => setSections(path, () => sectionsFromMarkers(markers, bars))}>
            {L.importMarkers(markers.length)}
          </button>
        )}
      </div>

      {sections.length === 0 ? (
        <p class="muted small sections-empty">
          <ChordIcon size={44} />
          {L.empty}
        </p>
      ) : (
        <ul class="section-list">
          {sections.map((s) => (
            <li key={s.id} class={`section-row sec-${s.status} ${active.has(s.id) ? 'active' : ''}`}>
              <div class="section-row-head">
                <button class="icon play-section" title={L.loopThis} onClick={(e) => playSection(p, s, e.shiftKey)}>
                  ▶
                </button>
                <input
                  class="section-name"
                  value={s.name}
                  placeholder={barsLabel(s)}
                  aria-label={L.name}
                  onChange={(e) => set(s.id, { name: (e.target as HTMLInputElement).value.trim() })}
                />
                <button
                  class="icon danger"
                  title={L.delete}
                  onClick={() => confirm(L.confirmDelete(sectionLabel(s))) && setSections(path, (l) => removeSection(l, s.id))}
                >
                  ✕
                </button>
              </div>
              <div class="section-row-fields">
                <label class="inline">
                  {L.bars}
                  <input
                    type="number"
                    min={1}
                    max={bars}
                    value={s.fromBar + 1}
                    onChange={(e) => {
                      const from = bar(e);
                      set(s.id, { fromBar: from, toBar: Math.max(from, s.toBar) });
                    }}
                  />
                  –
                  <input
                    type="number"
                    min={1}
                    max={bars}
                    value={s.toBar + 1}
                    onChange={(e) => {
                      const to = bar(e);
                      set(s.id, { toBar: to, fromBar: Math.min(to, s.fromBar) });
                    }}
                  />
                </label>
                <select
                  class={`section-status sec-${s.status}`}
                  value={s.status}
                  aria-label={L.status}
                  onChange={(e) => set(s.id, { status: (e.target as HTMLSelectElement).value as SectionStatus })}
                >
                  {SECTION_STATUSES.map((st) => (
                    <option value={st}>{sectionStatusLabel(st)}</option>
                  ))}
                </select>
              </div>
              <div class="section-row-fields">
                <label class="inline">
                  {L.target}
                  <input
                    type="number"
                    min={TEMPO_MIN}
                    max={TEMPO_MAX}
                    value={s.targetTempo ?? ''}
                    placeholder="–"
                    onChange={(e) => {
                      const v = (e.target as HTMLInputElement).value;
                      set(s.id, {
                        targetTempo: v === '' ? undefined : Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(Number(v)))),
                      });
                    }}
                  />
                  %
                </label>
                <span
                  class={`best ${targetReached(s) ? 'reached' : ''}`}
                  title={L.bestTitle(s.lastTempo)}
                >
                  {s.cleanTempo !== undefined ? L.clean(s.cleanTempo) : s.lastTempo ? L.played(s.lastTempo) : L.notPlayed}
                  {targetReached(s) && ' ✓'}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {sections.length > 0 && (
        <p class="muted small">{L.footer}</p>
      )}
    </div>
  );
}
