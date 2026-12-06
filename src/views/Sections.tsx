import { updateSong } from '../lib/library';
import type { TabPlayer } from '../lib/player';
import {
  SECTION_STATUSES,
  SECTION_STATUS_LABEL,
  addSection,
  barsLabel,
  chain,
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
import { mutate } from '../lib/store';

export function setSections(path: string, fn: (list: Section[]) => Section[]) {
  mutate((lib) => {
    const song = lib.songs[path];
    if (!song) return lib;
    return updateSong(lib, path, { sections: fn(song.sections ?? []) });
  });
}

/** Loops a section; Shift chains it with the current loop. */
function playSection(p: TabPlayer, s: Section, shift: boolean) {
  if (shift) {
    p.setLoop(chain(p.loopEnabled.value ? p.loop.value : null, s));
    return;
  }
  p.setLoop(s);
  if (s.lastTempo) p.setTempo(s.lastTempo);
}

function tempoText(s: Section): string {
  if (s.cleanTempo === undefined) return s.targetTempo ? `→ ${s.targetTempo}%` : '';
  return s.targetTempo ? `✓${s.cleanTempo}/${s.targetTempo}%` : `✓${s.cleanTempo}%`;
}

/**
 * Quick access above the score: one chip per section, and "✓ Clean" to confirm that you just
 * played the loop cleanly at the current tempo.
 */
export function SectionBar({ p, sections, onClean }: { p: TabPlayer; sections: Section[]; onClean: () => void }) {
  const loop = p.loopEnabled.value ? p.loop.value : null;
  if (!sections.length && !loop) return null;
  const active = new Set(sectionsInLoop(sections, loop));
  return (
    <div class="section-bar" role="toolbar" aria-label="Sections">
      {sections.map((s) => (
        <button
          key={s.id}
          class={`chip sec-${s.status} ${active.has(s.id) ? 'active' : ''}`}
          title={`${barsLabel(s)} · ${SECTION_STATUS_LABEL[s.status]}. Click to loop, Shift-click to chain.`}
          onClick={(e) => playSection(p, s, e.shiftKey)}
        >
          <span class="dot" aria-hidden="true" />
          <span class="chip-name">{sectionLabel(s)}</span>
          {tempoText(s) && (
            <span class={`chip-tempo ${targetReached(s) ? 'reached' : ''}`}>{tempoText(s)}</span>
          )}
        </button>
      ))}
      <button
        class="clean-button"
        onClick={(e) => {
          onClean();
          (e.currentTarget as HTMLButtonElement).blur();
        }}
        title={`Played it cleanly at ${p.tempo.value}%? Confirm it (C). Only confirmed tempos count as your best.`}
      >
        ✓ Clean at {p.tempo.value}%
      </button>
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

  return (
    <div class="sections-panel">
      <div class="sections-actions">
        <button
          class="primary"
          disabled={!loop}
          title={loop ? `Add ${barsLabel(loop)} as a section` : 'Select bars in the tab first'}
          onClick={() => loop && setSections(path, (l) => addSection(l, loop))}
        >
          + Add loop as section
        </button>
        {sections.length === 0 && markers.length > 0 && (
          <button onClick={() => setSections(path, () => sectionsFromMarkers(markers, bars))}>
            Import {markers.length} {markers.length === 1 ? 'marker' : 'markers'}
          </button>
        )}
      </div>

      {sections.length === 0 ? (
        <p class="muted small sections-empty">
          <ChordIcon size={44} />
          Split the song into parts like Intro, Verse or Solo and track each one separately. Select bars in the tab,
          then add the loop as a section.
        </p>
      ) : (
        <ul class="section-list">
          {sections.map((s) => (
            <li key={s.id} class={`section-row sec-${s.status} ${active.has(s.id) ? 'active' : ''}`}>
              <div class="section-row-head">
                <button class="icon play-section" title="Loop this section" onClick={(e) => playSection(p, s, e.shiftKey)}>
                  ▶
                </button>
                <input
                  class="section-name"
                  value={s.name}
                  placeholder={barsLabel(s)}
                  aria-label="Section name"
                  onChange={(e) => set(s.id, { name: (e.target as HTMLInputElement).value.trim() })}
                />
                <button
                  class="icon danger"
                  title="Delete section"
                  onClick={() => confirm(`Delete section “${sectionLabel(s)}”?`) && setSections(path, (l) => removeSection(l, s.id))}
                >
                  ✕
                </button>
              </div>
              <div class="section-row-fields">
                <label class="inline">
                  Bars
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
                  aria-label="Section status"
                  onChange={(e) => set(s.id, { status: (e.target as HTMLSelectElement).value as SectionStatus })}
                >
                  {SECTION_STATUSES.map((st) => (
                    <option value={st}>{SECTION_STATUS_LABEL[st]}</option>
                  ))}
                </select>
              </div>
              <div class="section-row-fields">
                <label class="inline">
                  Target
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
                  title={`Highest tempo you confirmed with “✓ Clean”${s.lastTempo ? `. Last played back at ${s.lastTempo}%.` : '.'}`}
                >
                  {s.cleanTempo !== undefined ? `Clean ${s.cleanTempo}%` : s.lastTempo ? `Played ${s.lastTempo}%` : 'Not played yet'}
                  {targetReached(s) && ' ✓'}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {sections.length > 0 && (
        <p class="muted small">
          Played a loop cleanly? Press “✓ Clean” (C): it counts for every section the loop covers. Shift-click to
          chain sections.
        </p>
      )}
    </div>
  );
}
