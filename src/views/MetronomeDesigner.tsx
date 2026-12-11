// Settings → Metronome: the device's metronome sound (clickkit.ts) and up to MAX_OWN own metronomes,
// each a named drum grid: rows are drums, columns the steps of a bar (beats, and between them as many
// steps as the note value says). One grid per time signature; time signatures without one follow the
// grid edited last. A tempo to try it with (not stored: the metronome plays at the piece's tempo).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  DESIGN_METERS,
  DRUMS,
  type Drum,
  type Grid,
  type KitId,
  MAX_OWN,
  NAME_MAX,
  NOTE_VALUES,
  PRESET_IDS,
  clickKit,
  gridFor,
  newOwnKit,
  ownKitId,
  ownKitOf,
  ownKits,
  setClickKit,
  setOwnKits,
  toggleStep,
  withGrid,
  withNoteValue,
  withRow,
  withoutMeter,
  withoutRow,
} from '../lib/clickkit';
import { Metronome, playDrum } from '../lib/click';
import { normalizeMetronome, parseMeter } from '../lib/metronome';
import { t } from '../lib/i18n';
import { DrumIcon, NoteValueIcon } from './drumIcons';

const DRUM_IDS = Object.keys(DRUMS) as Drum[];
const settingsFor = (meter: string, bpm: number) => normalizeMetronome({ meter, bpm, volume: 80 });

export function MetronomeSection({ focus }: { focus: boolean }) {
  const L = t().clickKit;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ block: 'start' });
  }, [focus]);
  const own = ownKits.value;
  const current = clickKit.value;
  const [editId, setEditId] = useState<string | null>(() => ownKitOf(current)?.id ?? own[0]?.id ?? null);
  const k = own.find((o) => o.id === editId) ?? null;
  const [key, setKey] = useState<string>(() => k?.last ?? '4/4');
  const meter = parseMeter(key)!;
  const [bpm, setBpm] = useState(96);
  const [palette, setPalette] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const m = useMemo(() => new Metronome(settingsFor(key, bpm)), []);
  useEffect(() => () => m.destroy(), [m]);
  useEffect(() => {
    m.kit = k ? ownKitId(k.id) : null;
    if (!k) m.stop();
    m.set(settingsFor(key, bpm));
  }, [key, bpm, k?.id]);
  const running = m.running.value;
  const sounding = running ? m.beat.value : -1;

  const edit = (id: string) => {
    const next = own.find((o) => o.id === id);
    setEditId(id);
    setKey(next?.last ?? '4/4');
    setPalette(false);
    setConfirmDelete(false);
  };
  const choose = (id: KitId) => {
    setClickKit(id);
    const o = ownKitOf(id);
    if (o) edit(o.id);
    else if (!running) m.preview(id);
  };
  const create = () => {
    const id = Date.now().toString(36);
    setOwnKits([...own, newOwnKit(id, L.newName(own.length + 1))]);
    setClickKit(ownKitId(id));
    setEditId(id);
    setKey('4/4');
  };
  const update = (fn: (g: Grid) => Grid) => {
    if (!k) return;
    setOwnKits(own.map((o) => (o.id === k.id ? withGrid(o, meter, fn(gridFor(o, meter))) : o)));
    setClickKit(ownKitId(k.id));
  };

  return (
    <section class="settings-section metro-design" id="metronome" ref={ref}>
      <h2>{L.title}</h2>
      <p class="muted">{L.shared}</p>
      <div class="metro-kits" role="group" aria-label={L.sound}>
        {PRESET_IDS.map((p) => (
          <button key={p} class={current === p ? 'on' : ''} aria-pressed={current === p} onClick={() => choose(p)}>
            {L.kits[p]}
          </button>
        ))}
        <span class="metro-kits-sep" aria-hidden="true" />
        {own.map((o) => {
          const id = ownKitId(o.id);
          return (
            <button key={o.id} class={`${current === id ? 'on' : ''} ${o.id === editId ? 'editing' : ''}`} aria-pressed={current === id} onClick={() => choose(id)}>
              {o.name}
            </button>
          );
        })}
        {own.length < MAX_OWN && (
          <button class="metro-new" onClick={create}>
            {L.newKit}
          </button>
        )}
      </div>
      {own.length >= MAX_OWN && <p class="muted small">{L.limit(MAX_OWN)}</p>}

      {!k ? (
        <p class="muted">{L.ownIntro}</p>
      ) : (
        <OwnEditor
          key={k.id}
          name={k.name}
          saved={k.grids}
          grid={gridFor(k, meter)}
          meterKey={key}
          beats={meter.n}
          bpm={bpm}
          running={running}
          sounding={sounding}
          palette={palette}
          confirmDelete={confirmDelete}
          onRename={(name) => setOwnKits(own.map((o) => (o.id === k.id ? { ...o, name } : o)))}
          onDelete={() => {
            if (!confirmDelete) return setConfirmDelete(true);
            const rest = own.filter((o) => o.id !== k.id);
            setOwnKits(rest);
            setConfirmDelete(false);
            setEditId(rest[0]?.id ?? null);
            setKey(rest[0]?.last ?? '4/4');
          }}
          onCancelDelete={() => setConfirmDelete(false)}
          onPlay={() => m.toggle()}
          onBpm={setBpm}
          onMeter={setKey}
          onGrid={update}
          onResetMeter={() => setOwnKits(own.map((o) => (o.id === k.id ? withoutMeter(o, meter) : o)))}
          onPalette={setPalette}
        />
      )}
    </section>
  );
}

interface EditorProps {
  name: string;
  saved: Record<string, Grid>;
  grid: Grid;
  meterKey: string;
  beats: number;
  bpm: number;
  running: boolean;
  sounding: number;
  palette: boolean;
  confirmDelete: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
  onCancelDelete: () => void;
  onPlay: () => void;
  onBpm: (bpm: number) => void;
  onMeter: (key: string) => void;
  onGrid: (fn: (g: Grid) => Grid) => void;
  onResetMeter: () => void;
  onPalette: (open: boolean) => void;
}

function OwnEditor(p: EditorProps) {
  const L = t().clickKit;
  const { grid, beats } = p;
  const clampBpm = (v: number) => Math.min(220, Math.max(40, v));
  const steps = (beat: number) => Array.from({ length: grid.sub }, (_, r) => beat * grid.sub + r);
  return (
    <div class="metro-own">
      <div class="metro-own-head">
        <div class="metro-own-title">
          <input
            class="metro-name"
            value={p.name}
            maxLength={NAME_MAX}
            aria-label={L.name}
            onInput={(e) => p.onRename((e.target as HTMLInputElement).value)}
            onBlur={(e) => !(e.target as HTMLInputElement).value.trim() && p.onRename(L.newName(1))}
          />
          {p.confirmDelete ? (
            <span class="metro-confirm">
              <button class="danger" onClick={p.onDelete}>
                {L.deleteConfirm}
              </button>
              <button onClick={p.onCancelDelete}>{L.cancel}</button>
            </span>
          ) : (
            <button class="icon-button" aria-label={L.delete} title={L.delete} onClick={p.onDelete}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
              </svg>
            </button>
          )}
        </div>
        <div class="metro-transport">
          <button class={`metro-play ${p.running ? 'playing' : ''}`} aria-label={p.running ? L.stop : L.play} title={p.running ? L.stop : L.play} onClick={p.onPlay}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              {p.running ? <rect x="3" y="3" width="10" height="10" rx="1" fill="currentColor" /> : <path d="M4 2.5l9.5 5.5L4 13.5z" fill="currentColor" />}
            </svg>
          </button>
          <button class="icon-button" aria-label={L.slower} onClick={() => p.onBpm(clampBpm(p.bpm - 5))}>
            −
          </button>
          <input type="range" min={40} max={220} value={p.bpm} aria-label={L.tempo} aria-valuetext={`${p.bpm} BPM`} onInput={(e) => p.onBpm(Number((e.target as HTMLInputElement).value))} />
          <button class="icon-button" aria-label={L.faster} onClick={() => p.onBpm(clampBpm(p.bpm + 5))}>
            +
          </button>
          <span class="metro-bpm">
            <b>{p.bpm}</b> <span class="muted">BPM</span>
          </span>
        </div>
      </div>

      <div class="metro-own-opts">
        <div class="segmented metro-meters" role="radiogroup" aria-label={L.meter}>
          {DESIGN_METERS.map((key) => {
            const [n, d] = key.split('/');
            return (
              <button key={key} role="radio" aria-checked={key === p.meterKey} class={key === p.meterKey ? 'on' : ''} aria-label={key} title={p.saved[key] ? L.saved : undefined} onClick={() => p.onMeter(key)}>
                <span class="metro-ts" aria-hidden="true">
                  <span>{n}</span>
                  <span>{d}</span>
                </span>
                {p.saved[key] && <span class="metro-saved" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div class="segmented metro-values" role="radiogroup" aria-label={L.noteValue}>
          {NOTE_VALUES.map((v) => (
            <button key={v} role="radio" aria-checked={grid.sub === v} class={grid.sub === v ? 'on' : ''} aria-label={L.noteValues[v]} title={L.noteValues[v]} onClick={() => p.onGrid((g) => withNoteValue(g, v))}>
              <NoteValueIcon value={v} />
            </button>
          ))}
        </div>
      </div>

      <div class="metro-grid">
        <div class="metro-row metro-nums" aria-hidden="true">
          <span class="metro-lab" />
          <div class="metro-steps">
            {Array.from({ length: beats }, (_, b) => (
              <div key={b} class="metro-group">
                {steps(b).map((s, r) => (
                  <span key={s} class="metro-cell">
                    {r === 0 ? b + 1 : ''}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        {grid.rows.map((d) => (
          <div key={d} class="metro-row">
            <span class="metro-lab">
              <span class="metro-ico" title={L.drums[d]}>
                <DrumIcon drum={d} />
              </span>
              <span class="metro-lab-name">{L.drums[d]}</span>
              <button class="metro-rm" aria-label={L.removeRow(L.drums[d])} title={L.removeRow(L.drums[d])} onClick={() => p.onGrid((g) => withoutRow(g, d))}>
                ×
              </button>
            </span>
            <div class="metro-steps">
              {Array.from({ length: beats }, (_, b) => (
                <div key={b} class={`metro-group ${b === p.sounding ? 'now' : ''}`}>
                  {steps(b).map((s, r) => {
                    const on = !!grid.hits[d]?.includes(s);
                    return (
                      <button
                        key={s}
                        class={`metro-cell ${r === 0 ? 'beat' : ''} ${on ? 'on' : ''}`}
                        aria-pressed={on}
                        aria-label={L.cell(L.drums[d], b + 1, r, grid.sub)}
                        onClick={() => {
                          p.onGrid((g) => toggleStep(g, d, s));
                          if (!on && !p.running) playDrum({ drum: d, velocity: 100 });
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        ))}
        <div class="metro-row">
          <span class="metro-lab">
            <button class="metro-add" aria-expanded={p.palette} aria-label={L.addSound} onClick={() => p.onPalette(!p.palette)}>
              +<span class="metro-lab-name">&nbsp;{L.addShort}</span>
            </button>
          </span>
        </div>
      </div>
      {p.palette && (
        <div class="metro-palette" role="group" aria-label={L.addSound}>
          {DRUM_IDS.filter((d) => !grid.rows.includes(d)).map((d) => (
            <button
              key={d}
              onClick={() => {
                p.onGrid((g) => withRow(g, d));
                p.onPalette(false);
                playDrum({ drum: d, velocity: 100 });
              }}
            >
              <DrumIcon drum={d} size={24} />
              <span>{L.drums[d]}</span>
            </button>
          ))}
        </div>
      )}

      <p class="muted small">
        {p.saved[p.meterKey] ? L.accentNote : L.derived(p.meterKey)}{' '}
        {p.saved[p.meterKey] && Object.keys(p.saved).length > 1 && (
          <button class="link-button" onClick={p.onResetMeter}>
            {L.resetMeter}
          </button>
        )}
      </p>
    </div>
  );
}
