// Settings → Metronome: the device's metronome sound (clickkit.ts), and the own metronome's designer:
// pick a time signature, tap a beat, give it a drum and a volume. Patterns are kept per time signature;
// the one edited last is the base for time signatures without one.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DESIGN_METERS, DRUMS, type Drum, type Hit, customKit, patternFor, setClickKit, setCustomKit, withBeat, withoutMeter } from '../lib/clickkit';
import { Metronome, playDrum } from '../lib/click';
import { normalizeMetronome, parseMeter } from '../lib/metronome';
import { t } from '../lib/i18n';
import { ClickKitChips } from './ClickKitChips';

const DRUM_IDS = Object.keys(DRUMS) as Drum[];
const settingsFor = (meter: string) => normalizeMetronome({ meter, bpm: 100, volume: 80 });

export function MetronomeSection({ focus }: { focus: boolean }) {
  const L = t().clickKit;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ block: 'start' });
  }, [focus]);
  const custom = customKit.value;
  const [key, setKey] = useState<string>(() => (custom.last && parseMeter(custom.last) ? custom.last : '4/4'));
  const meter = parseMeter(key)!;
  const [picked, setPicked] = useState(0);
  const beat = Math.min(picked, meter.n - 1);
  const m = useMemo(() => {
    const met = new Metronome(settingsFor(key));
    met.kit = 'custom';
    return met;
  }, []);
  useEffect(() => () => m.destroy(), [m]);
  useEffect(() => m.set(settingsFor(key)), [key]);
  const pattern = patternFor(custom, meter);
  const hit = pattern[beat];
  const running = m.running.value;
  const sounding = running ? m.beat.value : -1;

  const change = (h: Hit) => {
    setCustomKit(withBeat(custom, meter, beat, h));
    setClickKit('custom');
  };
  const pickBeat = (i: number) => {
    setPicked(i);
    if (!running) playDrum(pattern[i]);
  };

  return (
    <section class="settings-section metro-design" id="metronome" ref={ref}>
      <h2>{L.title}</h2>
      <p class="muted">{L.shared}</p>
      <div class="metro-design-kits">
        <ClickKitChips onPick={(k) => k !== 'custom' && !running && m.preview(k)} hideLink />
      </div>

      <div class="tone-row metro-own">
        <div class="tone-head">
          <h3>{L.ownTitle}</h3>
          <button class={`tone-listen ${running ? 'active' : ''}`} onClick={() => m.toggle()}>
            {running ? L.stop : L.play}
          </button>
          <button class="tone-reset" disabled={!custom.patterns[key]} onClick={() => setCustomKit(withoutMeter(custom, meter))}>
            {L.resetMeter}
          </button>
        </div>
        <p class="muted small">{L.ownIntro}</p>

        <div class="segmented metro-meters" role="radiogroup" aria-label={L.meter}>
          {DESIGN_METERS.map((k) => (
            <button key={k} role="radio" aria-checked={k === key} class={k === key ? 'on' : ''} onClick={() => setKey(k)} title={custom.patterns[k] ? L.saved : undefined}>
              {k}
              {custom.patterns[k] && <span class="metro-saved" aria-label={L.saved}>•</span>}
            </button>
          ))}
        </div>

        <div class="metro-beats" role="radiogroup" aria-label={L.beats}>
          {pattern.map((h, i) => (
            <button
              key={i}
              role="radio"
              aria-checked={i === beat}
              class={`metro-beat ${i === beat ? 'on' : ''} ${i === sounding ? 'now' : ''}`}
              aria-label={L.beatLabel(i + 1, L.drums[h.drum])}
              onClick={() => pickBeat(i)}
            >
              <span class="metro-beat-n">{i + 1}</span>
              <span class="metro-beat-drum">{L.drums[h.drum]}</span>
            </button>
          ))}
        </div>

        <div class="metro-beat-edit">
          <h4>{L.beat(beat + 1)}</h4>
          <div class="chips">
            {DRUM_IDS.map((d) => (
              <button
                key={d}
                class={hit.drum === d ? 'active' : ''}
                aria-pressed={hit.drum === d}
                onClick={() => {
                  change({ ...hit, drum: d });
                  playDrum({ ...hit, drum: d });
                }}
              >
                {L.drums[d]}
              </button>
            ))}
          </div>
          <label class="tone-knob metro-velocity">
            <span class="tone-knob-label">{L.volume}</span>
            <span class="tone-slider">
              <input
                type="range"
                min={20}
                max={127}
                value={hit.velocity}
                aria-valuetext={`${Math.round((hit.velocity / 127) * 100)}%`}
                onChange={(e) => {
                  const v = Number((e.target as HTMLInputElement).value);
                  change({ ...hit, velocity: v });
                  if (!running) playDrum({ ...hit, velocity: v });
                }}
              />
            </span>
          </label>
        </div>
        <p class="muted small">{L.fallback}</p>
      </div>
    </section>
  );
}
