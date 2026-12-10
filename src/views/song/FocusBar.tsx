// Focus mode: a floating bar at the bottom of the score (on a computer where the mouse usually is) with play,
// tempo, a section picker, ✓ Clean and the button that leaves focus mode (also key F). On a phone the tempo is
// the compact − % + and the notation size shows only when there is room (phone turned sideways).
import { barsLabel, sectionLabel, type Section } from '../../lib/sections';
import type { TabPlayer } from '../../lib/player';
import { t } from '../../lib/i18n';
import { playSection } from '../Sections';
import { TempoControl } from './Controls';
import { FocusIcon, PhoneTempo, ZoomButtons } from './PhonePlayer';

const OTHER_LOOP = '__loop';

export function FocusBar({
  p,
  sections,
  onClean,
  exit,
  phone = false,
}: {
  p: TabPlayer;
  sections: Section[];
  onClean: () => void;
  exit: () => void;
  phone?: boolean;
}) {
  const L = t().song;
  const loop = p.loopEnabled.value ? p.loop.value : null;
  // The picker shows the section the loop is on; a loop of other bars gets an entry of its own.
  const match = loop && sections.find((s) => s.fromBar === loop.fromBar && s.toBar === loop.toBar);
  const value = match ? match.id : loop ? OTHER_LOOP : '';
  return (
    <div class={`controls focus-bar ${phone ? 'focus-bar-phone' : ''}`} role="toolbar" aria-label={L.focus}>
      <button
        class="play primary"
        disabled={!p.ready.value}
        onClick={() => p.playPause()}
        title={L.keySpace}
        aria-label={phone ? (p.active.value ? L.pause : L.play) : undefined}
      >
        {phone ? <MarkWord text={p.active.value ? L.pause : L.play} /> : p.active.value ? L.pause : L.play}
      </button>
      {phone ? <PhoneTempo p={p} /> : <TempoControl p={p} />}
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
        aria-label={phone ? L.cleanShort : undefined}
      >
        {phone ? <MarkWord text={L.cleanShort} /> : L.cleanShort}
      </button>
      <span class="focus-zoom" role="group" aria-label={L.notationSize} title={L.notationSize}>
        {/* a magnifier, so − + here isn't taken for the tempo's */}
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        </svg>
        <ZoomButtons p={p} phone={phone} />
      </span>
      <button class="icon focus-leave" onClick={exit} aria-label={phone ? L.focusExit : `${L.focusExit} (F)`} title={phone ? L.focusExit : `${L.focusExit} (F)`}>
        <FocusIcon exit />
      </button>
    </div>
  );
}

/** "▶ Play" as mark + word, so a narrow phone can hide the word (CSS); the button keeps the whole label. */
function MarkWord({ text }: { text: string }) {
  const i = text.indexOf(' ');
  return (
    <>
      <span aria-hidden="true">{text.slice(0, i)}</span>
      <span class="word" aria-hidden="true">
        {text.slice(i)}
      </span>
    </>
  );
}

/** The focus button on the score (computer): bottom right, like the phone's score tools. */
export function FocusToggle({ p, focus, setFocus }: { p: TabPlayer; focus: boolean; setFocus: (on: boolean) => void }) {
  const L = t().song;
  const label = `${focus ? L.focusExit : L.focus} (F)`;
  return (
    <div class="score-tools focus-toggle" role="group" aria-label={L.notationSize}>
      <ZoomButtons p={p} phone={false} />
      <button class="icon" onClick={() => setFocus(!focus)} aria-label={label} title={label} aria-pressed={focus}>
        <FocusIcon exit={focus} />
      </button>
    </div>
  );
}
