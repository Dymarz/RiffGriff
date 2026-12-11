// The metronome sound (click kit) of this device, picked in either metronome's menu (clickkit.ts).
import { KIT_IDS, type KitId, clickKit, setClickKit } from '../lib/clickkit';
import { t } from '../lib/i18n';

/** `onPick`: after a sound was chosen (to let it be heard). */
export function ClickKitChips({ onPick }: { onPick?: (kit: KitId) => void }) {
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
      <p class="muted small">{L.shared}</p>
    </section>
  );
}
