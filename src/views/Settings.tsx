// Settings (#/settings): the guitar sound per guitar on this device (lib/guitartone.ts), each with a short
// phrase to listen to (lib/tonepreview.ts), and the metronome sound with the own metronome (MetronomeDesigner), and how long
// opening the folder took (FolderTimes). Reached from the gear in the top bar, on a phone from "More".
import { useEffect, useMemo, useState } from 'preact/hooks';
import { BRIGHTNESS_RANGE, DEFAULT_TONE, type GuitarTone, type GuitarTones, RELEASE_RANGE, VOLUME_RANGE, isDefaultTone, loadTones, saveTones } from '../lib/guitartone';
import { TonePreview } from '../lib/tonepreview';
import { t } from '../lib/i18n';
import { route } from '../lib/router';
import { MetronomeSection } from './MetronomeDesigner';
import { FolderTimes } from './FolderTimes';

const MAIN = [24, 25, 27, 29, 30];
const MORE = [26, 28, 31];

export function SettingsView() {
  const L = t().settings;
  const r = route.value;
  const [tones, setTones] = useState<GuitarTones>(loadTones);
  const preview = useMemo(() => new TonePreview(), []);
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __tonePreview: TonePreview }).__tonePreview = preview; // for browser tests
    return () => preview.destroy();
  }, [preview]);
  const update = (program: number, tone: GuitarTone) => {
    const next = { ...tones, [program]: tone };
    setTones(next);
    saveTones(next);
  };
  const row = (p: number) => <GuitarRow key={p} program={p} tone={tones[p]} onChange={(tone) => update(p, tone)} preview={preview} />;
  const anyChanged = Object.values(tones).some((v) => !isDefaultTone(v));
  return (
    <div class="page narrow settings-page">
      <h1>{L.title}</h1>
      <section class="settings-section">
        <h2>{L.soundTitle}</h2>
        <p class="muted">{L.soundIntro}</p>
        <div class="tone-list">{MAIN.map(row)}</div>
        <details class="tone-more">
          <summary>{L.more}</summary>
          <div class="tone-list">{MORE.map(row)}</div>
        </details>
        <button
          class="tone-reset-all"
          disabled={!anyChanged}
          onClick={() => {
            const next = loadTones();
            for (const k of Object.keys(next)) next[Number(k)] = { ...DEFAULT_TONE };
            setTones(next);
            saveTones(next);
          }}
        >
          {L.resetAll}
        </button>
      </section>
      <MetronomeSection focus={r.name === 'settings' && r.part === 'metronome'} />
      <FolderTimes />
    </div>
  );
}

function GuitarRow({ program, tone, onChange, preview }: { program: number; tone: GuitarTone; onChange: (t: GuitarTone) => void; preview: TonePreview }) {
  const L = t().settings;
  const old = tone.samples === 'old';
  const playing = preview.playing.value === program;
  const id = `tone-${program}`;
  return (
    <div class={`tone-row ${old ? 'old' : ''}`}>
      <div class="tone-head">
        <h3 id={id}>
          {L.guitars[program]}
          {!isDefaultTone(tone) && <span class="tone-changed">{L.changed}</span>}
        </h3>
        <div class="segmented" role="radiogroup" aria-label={L.samples} title={L.samplesTitle}>
          {(['new', 'old'] as const).map((s) => (
            <button key={s} role="radio" aria-checked={tone.samples === s} class={tone.samples === s ? 'on' : ''} onClick={() => onChange({ ...tone, samples: s })}>
              {s === 'new' ? L.samplesNew : L.samplesOld}
            </button>
          ))}
        </div>
        <button class={`tone-listen ${playing ? 'active' : ''}`} onClick={() => (playing ? preview.stop() : void preview.play(program, tone))}>
          {playing ? L.stop : L.listen}
        </button>
        <button class="tone-reset" disabled={isDefaultTone(tone)} onClick={() => onChange({ ...DEFAULT_TONE })}>
          {L.reset}
        </button>
      </div>
      <div class="tone-knobs" aria-labelledby={id}>
        <Knob label={L.volume} value={tone.volume} range={VOLUME_RANGE} disabled={old} show={L.db(tone.volume)} onInput={(v) => onChange({ ...tone, volume: v })} />
        <Knob label={L.brightness} value={tone.brightness} range={BRIGHTNESS_RANGE} disabled={old} ends={[L.dark, L.bright]} onInput={(v) => onChange({ ...tone, brightness: v })} />
        <Knob label={L.release} value={tone.release} range={RELEASE_RANGE} disabled={old} ends={[L.short, L.long]} onInput={(v) => onChange({ ...tone, release: v })} />
      </div>
    </div>
  );
}

function Knob(props: { label: string; value: number; range: readonly [number, number]; disabled: boolean; show?: string; ends?: [string, string]; onInput: (v: number) => void }) {
  const { label, value, range, disabled, show, ends, onInput } = props;
  return (
    <label class="tone-knob">
      <span class="tone-knob-label">
        {label}
        {show && <span class="muted"> {show}</span>}
      </span>
      <span class="tone-slider">
        {ends && <span class="muted small">{ends[0]}</span>}
        <input type="range" min={range[0]} max={range[1]} step={1} value={value} disabled={disabled} onInput={(e) => onInput(Number(e.currentTarget.value))} />
        {ends && <span class="muted small">{ends[1]}</span>}
      </span>
    </label>
  );
}
