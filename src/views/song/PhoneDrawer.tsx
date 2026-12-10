// The ⋯ drawer of the tab player on a phone: four tabs instead of one long list.
// Practice (timer, ✓ Clean, metronome, count-in, trainer, rest) · Sections (tap to loop; editing behind a button)
// · Sound (track, capo, guitar, notation view) · Notes (status and notes).
import type { ComponentChildren } from 'preact';
import type { Signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import type { TabPlayer } from '../../lib/player';
import type { PracticeTimer } from '../../lib/practice';
import { LOOP_GAPS, normalizeLoopGap } from '../../lib/mix';
import { addSection, barsLabel, followingRange, sectionLabel, sectionsInLoop, targetReached, type Section } from '../../lib/sections';
import { setSections } from '../../lib/actions';
import { library } from '../../lib/store';
import { t } from '../../lib/i18n';
import { StatusSelect } from '../common';
import { SectionsPanel, playSection } from '../Sections';
import { TabClickOptions } from '../TabClickOptions';
import { PracticeClock } from './PracticeClock';
import { CapoSelect, GuitarSelect, TrackPicker } from './Sound';
import { NotationViewSelect } from './NotationView';

export type DrawerTab = 'practice' | 'sections' | 'sound' | 'notes';

/** Tabs at the top of a phone drawer (also the sheet music drawer). */
export function DrawerTabs<T extends string>({ tabs, tab, setTab }: { tabs: [T, string, number?][]; tab: T; setTab: (t: T) => void }) {
  return (
    <div class="segmented drawer-tabs" role="tablist" aria-label={t().song.moreControls}>
      {tabs.map(([n, label, count]) => (
        <button key={n} role="tab" aria-selected={tab === n} class={tab === n ? 'active' : ''} onClick={() => setTab(n)}>
          {label}
          {!!count && <span class="count">{count}</span>}
        </button>
      ))}
    </div>
  );
}

/** One line of the drawer: a label left, its control right. */
export function Row({ label, children }: { label: ComponentChildren; children: ComponentChildren }) {
  return (
    <div class="drawer-row">
      <span>{label}</span>
      <span class="drawer-row-control">{children}</span>
    </div>
  );
}

export function Toggle({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  return (
    <button class={`toggle ${on ? 'active' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)}>
      <span class="toggle-knob" aria-hidden="true" />
    </button>
  );
}

export function PracticePane({
  p,
  manual,
  timer,
  trainerOpen,
  toggleTrainer,
  onClean,
}: {
  p: TabPlayer;
  manual: Signal<boolean>;
  timer: PracticeTimer;
  trainerOpen: boolean;
  toggleTrainer: () => void;
  onClean: () => void;
}) {
  const L = t().song;
  return (
    <>
      <div class="drawer-line">
        <PracticeClock p={p} manual={manual} timer={timer} />
        <button class="clean-button" onClick={onClean} title={t().sections.cleanTitle(p.tempo.value)}>
          {t().sections.cleanAt(p.tempo.value)}
        </button>
      </div>
      <Row label={L.metronome}>
        <TabClickOptions p={p} />
        <Toggle on={p.metronome.value} set={(v) => p.setMetronome(v)} label={L.metronome} />
      </Row>
      <Row label={L.countIn}>
        <Toggle on={p.countIn.value} set={(v) => p.setCountIn(v)} label={L.countIn} />
      </Row>
      <Row label={L.trainer}>
        <Toggle on={trainerOpen} set={toggleTrainer} label={L.trainer} />
      </Row>
      <Row label={L.restShort}>
        <select
          value={p.loopGap.value}
          aria-label={L.restLabel}
          onChange={(e) => p.setLoopGap(normalizeLoopGap(Number((e.target as HTMLSelectElement).value)))}
        >
          {LOOP_GAPS.map((g) => (
            <option key={g} value={g}>
              {g === 0 ? L.noRest : L.rest(g)}
            </option>
          ))}
        </select>
      </Row>
    </>
  );
}

/** Sections as a list to tap (loops it and closes the drawer); names, bars and status behind "Edit". */
export function SectionsPane({ p, path, sections, close }: { p: TabPlayer; path: string; sections: Section[]; close: () => void }) {
  const [edit, setEdit] = useState(false);
  const L = t().sections;
  const S = t().song;
  if (edit || sections.length === 0) {
    return (
      <>
        {sections.length > 0 && (
          <div class="pane-head">
            <button onClick={() => setEdit(false)}>{S.editDone}</button>
          </div>
        )}
        <SectionsPanel p={p} path={path} sections={sections} />
      </>
    );
  }
  const loop = p.loop.value;
  const bars = p.barCount.value;
  const exists = !!loop && sections.some((s) => s.fromBar === loop.fromBar && s.toBar === loop.toBar);
  const active = new Set(sectionsInLoop(sections, p.loopEnabled.value ? loop : null));
  return (
    <>
      <div class="pane-head">
        <button
          disabled={!loop || exists}
          title={!loop ? S.selectBarsFirst : exists ? L.exists(barsLabel(loop)) : L.addTitle(barsLabel(loop))}
          onClick={() => {
            if (!loop) return;
            const next = followingRange(loop, bars);
            setSections(path, (l) => addSection(l, loop));
            if (next) p.setLoop(next);
          }}
        >
          {L.add}
        </button>
        <button onClick={() => setEdit(true)}>{S.editSections}</button>
      </div>
      <ul class="phone-sections">
        {sections.map((s) => (
          <li key={s.id}>
            <button
              class={`sec-${s.status} ${active.has(s.id) ? 'active' : ''}`}
              onClick={() => {
                playSection(p, s, false);
                close();
              }}
            >
              <span class="dot" aria-hidden="true" />
              <span class="sec-name">{sectionLabel(s)}</span>
              <span class="muted">{barsLabel(s)}</span>
              <span class={`best ${targetReached(s) ? 'reached' : ''}`}>
                {s.cleanTempo !== undefined ? `✓${s.cleanTempo}%` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function SoundPane({ p, path }: { p: TabPlayer; path: string }) {
  return (
    <div class="sound-pane">
      <TrackPicker p={p} path={path} inBar={false} />
      <CapoSelect p={p} path={path} />
      <GuitarSelect p={p} path={path} />
      <NotationViewSelect p={p} />
    </div>
  );
}

export function NotesPane({ path, notes }: { path: string; notes: ComponentChildren }) {
  const song = library.value.songs[path];
  if (!song) return null;
  return (
    <>
      <Row label={t().statusLabel}>
        <StatusSelect path={path} status={song.status} />
      </Row>
      <div class="notes phone-notes">{notes}</div>
    </>
  );
}
