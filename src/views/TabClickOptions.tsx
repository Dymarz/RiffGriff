// Sound, accents and volume of the metronome that clicks along with tab playback.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { TabPlayer } from '../lib/player';
import { TAB_ACCENTS, TAB_CLICK_SOUNDS } from '../lib/tabclick';
import { t } from '../lib/i18n';

export function TabClickOptions({ p }: { p: TabPlayer }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);
  const s = p.clickSettings.value;
  const L = t().tabClick;
  return (
    <div class="metro-options" ref={ref}>
      <button class={`metro-options-button ${open ? 'active' : ''}`} aria-expanded={open} aria-label={L.options} title={L.options} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div class="metro-popover" role="dialog" aria-label={L.options}>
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
