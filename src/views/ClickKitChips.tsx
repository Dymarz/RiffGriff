// The metronome sound of this device, picked in either metronome's menu (clickkit.ts): the presets and
// the own metronomes, which are built on the settings page (MetronomeDesigner.tsx).
import { type KitId, PRESET_IDS, clickKit, isPreset, ownKitId, ownKits, setClickKit } from '../lib/clickkit';
import { t } from '../lib/i18n';

/** `onPick`: after a sound was chosen (to let it be heard). */
export function ClickKitChips({ onPick }: { onPick?: (kit: KitId) => void }) {
  const current = clickKit.value;
  const L = t().clickKit;
  const chip = (id: KitId, label: string) => (
    <button
      key={id}
      class={current === id ? 'active' : ''}
      aria-pressed={current === id}
      onClick={() => {
        onPick?.(id);
        setClickKit(id);
      }}
    >
      {label}
    </button>
  );
  return (
    <section>
      <h3>{L.sound}</h3>
      <div class="chips">
        {PRESET_IDS.map((p) => chip(p, L.kits[p]))}
        {ownKits.value.map((o) => chip(ownKitId(o.id), o.name))}
      </div>
      {!isPreset(current) && <p class="muted small">{L.ownHint}</p>}
      <p class="small">
        <a href="#/settings/metronome">{L.build}</a> <span class="muted">{L.sharedShort}</span>
      </p>
    </section>
  );
}
