// The metronome sound (click kit) of this device, picked in either metronome's menu or in the settings
// (clickkit.ts). The own metronome ('custom') is built on the settings page.
import { KIT_IDS, type KitId, clickKit, setClickKit } from '../lib/clickkit';
import { t } from '../lib/i18n';

/** `onPick`: after a sound was chosen (to let it be heard). `hideLink`: on the settings page itself. */
export function ClickKitChips({ onPick, hideLink }: { onPick?: (kit: KitId) => void; hideLink?: boolean }) {
  const current = clickKit.value;
  const L = t().clickKit;
  return (
    <section>
      <h3>{L.sound}</h3>
      <div class="chips">
        {KIT_IDS.map((k) => (
          <button
            key={k}
            class={current === k ? 'active' : ''}
            aria-pressed={current === k}
            onClick={() => {
              onPick?.(k);
              setClickKit(k);
            }}
          >
            {L.kits[k]}
          </button>
        ))}
      </div>
      {current === 'custom' && <p class="muted small">{L.customHint}</p>}
      {!hideLink && (
        <p class="small">
          <a href="#/settings/metronome">{L.build}</a> <span class="muted">{L.sharedShort}</span>
        </p>
      )}
    </section>
  );
}
