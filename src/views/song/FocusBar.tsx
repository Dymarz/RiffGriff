// Focus mode on a computer: one slim bar above the score with play, tempo, a section picker and ✓ Clean.
// It is left with the button on the score (FocusToggle) or key F.
import { displayTitle } from '../../lib/library';
import { barsLabel, sectionLabel, type Section } from '../../lib/sections';
import type { TabPlayer } from '../../lib/player';
import { library } from '../../lib/store';
import { t } from '../../lib/i18n';
import { playSection } from '../Sections';
import { TempoControl } from './Controls';
import { FocusIcon } from './PhonePlayer';

const OTHER_LOOP = '__loop';

export function FocusBar({
  p,
  path,
  sections,
  onClean,
}: {
  p: TabPlayer;
  path: string;
  sections: Section[];
  onClean: () => void;
}) {
  const L = t().song;
  const song = library.value.songs[path];
  const loop = p.loopEnabled.value ? p.loop.value : null;
  // The picker shows the section the loop is on; a loop of other bars gets an entry of its own.
  const match = loop && sections.find((s) => s.fromBar === loop.fromBar && s.toBar === loop.toBar);
  const value = match ? match.id : loop ? OTHER_LOOP : '';
  return (
    <div class="controls focus-bar">
      <button class="play primary" disabled={!p.ready.value} onClick={() => p.playPause()} title={L.keySpace}>
        {p.active.value ? L.pause : L.play}
      </button>
      <button onClick={() => p.stop()} title={L.stop} aria-label={L.stop}>
        <span aria-hidden="true">■</span>
      </button>
      <TempoControl p={p} />
      {sections.length > 0 && (
        <label class="focus-sections">
          <span class="sr-only">{L.sectionPick}</span>
          <select
            value={value}
            title={L.sectionPick}
            onChange={(e) => {
              const id = (e.target as HTMLSelectElement).value;
              const s = sections.find((x) => x.id === id);
              if (s) playSection(p, s, false);
              else if (id === '') p.clearLoop();
              (e.target as HTMLSelectElement).blur(); // so Space plays again instead of opening the list
            }}
          >
            <option value="">{L.wholeSong}</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {sectionLabel(s)}
              </option>
            ))}
            {value === OTHER_LOOP && loop && <option value={OTHER_LOOP}>{barsLabel(loop)}</option>}
          </select>
        </label>
      )}
      <button
        class="clean-button"
        onClick={(e) => {
          onClean();
          (e.currentTarget as HTMLButtonElement).blur();
        }}
        title={t().sections.cleanTitle(p.tempo.value)}
      >
        {L.cleanShort}
      </button>
      <span class="focus-where muted">
        <span class="focus-title">{song ? displayTitle(path, song) : ''}</span> · {L.barOf(p.currentBar.value + 1, p.barCount.value)}
      </span>
    </div>
  );
}

/** The focus button on the score (computer): bottom right, like the phone's score tools. */
export function FocusToggle({ focus, setFocus }: { focus: boolean; setFocus: (on: boolean) => void }) {
  const L = t().song;
  const label = `${focus ? L.focusExit : L.focus} (F)`;
  return (
    <div class="score-tools focus-toggle">
      <button class="icon" onClick={() => setFocus(!focus)} aria-label={label} title={label} aria-pressed={focus}>
        <FocusIcon exit={focus} />
      </button>
    </div>
  );
}
