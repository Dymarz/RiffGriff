// Focus mode on a computer: a floating bar at the bottom of the score (where the mouse usually is) with play,
// tempo, a section picker, ✓ Clean and the button that leaves focus mode (also key F).
import { barsLabel, sectionLabel, type Section } from '../../lib/sections';
import type { TabPlayer } from '../../lib/player';
import { t } from '../../lib/i18n';
import { playSection } from '../Sections';
import { TempoControl } from './Controls';
import { FocusIcon } from './PhonePlayer';

const OTHER_LOOP = '__loop';

export function FocusBar({
  p,
  sections,
  onClean,
  exit,
}: {
  p: TabPlayer;
  sections: Section[];
  onClean: () => void;
  exit: () => void;
}) {
  const L = t().song;
  const loop = p.loopEnabled.value ? p.loop.value : null;
  // The picker shows the section the loop is on; a loop of other bars gets an entry of its own.
  const match = loop && sections.find((s) => s.fromBar === loop.fromBar && s.toBar === loop.toBar);
  const value = match ? match.id : loop ? OTHER_LOOP : '';
  return (
    <div class="controls focus-bar" role="toolbar" aria-label={L.focus}>
      <button class="play primary" disabled={!p.ready.value} onClick={() => p.playPause()} title={L.keySpace}>
        {p.active.value ? L.pause : L.play}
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
      <button class="icon focus-leave" onClick={exit} aria-label={`${L.focusExit} (F)`} title={`${L.focusExit} (F)`}>
        <FocusIcon exit />
      </button>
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
