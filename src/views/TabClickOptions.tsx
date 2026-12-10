// Sound, accents and volume of the metronome that clicks along with tab playback.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { TabPlayer } from '../lib/player';
import { TAB_ACCENTS, TAB_CLICK_SOUNDS } from '../lib/tabclick';
import { t } from '../lib/i18n';
import { useDismiss } from './hooks';

/** `extra`: more settings at the top of the menu (the count-in on a computer). */
export function TabClickOptions({ p, extra }: { p: TabPlayer; extra?: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const s = p.clickSettings.value;
  const L = t().tabClick;
  return (
    <div class="metro-options" ref={ref}>
      <button class={`metro-options-button ${open ? 'active' : ''}`} aria-expanded={open} aria-label={L.options} title={L.options} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div class="metro-popover" role="dialog" aria-label={L.options}>
          {extra}
          <section>
            <h3>{L.sound}</h3>
            <div class="chips">
              {TAB_CLICK_SOUNDS.map((snd) => (
                <button key={snd} class={s.sound === snd ? 'active' : ''} aria-pressed={s.sound === snd} onClick={() => p.setClickSettings({ ...s, sound: snd }, true)}>
                  {L.sounds[snd]}
                </button>
              ))}
            </div>
          </section>
          <section>
            <h3>{L.accents}</h3>
            <div class="chips">
              {TAB_ACCENTS.map((a) => (
                <button key={a} class={s.accent === a ? 'active' : ''} aria-pressed={s.accent === a} onClick={() => p.setClickSettings({ ...s, accent: a }, true)}>
                  {L.accentModes[a]}
                </button>
              ))}
            </div>
            <p class="muted small">{L.accentHint}</p>
          </section>
          <section class="row">
            <h3>{L.volume}</h3>
            <input
              type="range"
              min={0}
              max={100}
              value={s.volume}
              aria-label={L.volume}
              aria-valuetext={`${s.volume}%`}
              onChange={(e) => p.setClickSettings({ ...s, volume: Number((e.target as HTMLInputElement).value) }, true)}
            />
          </section>
          <p class="muted small">{L.note}</p>
        </div>
      )}
    </div>
  );
}
