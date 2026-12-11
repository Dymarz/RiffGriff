// The panel's "Piece" section: title, artist, instrument, tuning, capo, key, time signature and tempo. Title and the
// bar-1 settings are the piece's; instrument, tuning and capo are the shown track's. Open by itself for a piece
// without notes (a new one), folded otherwise. Changes go into the undo history like every other edit.
import { useEffect, useState } from 'preact/hooks';
import type { Edit, EditorSession } from '../../lib/editor';
import type * as alphaTab from '@coderline/alphatab';
import type { LibraryKey } from '../../lib/library';
import { pitchName } from '../../lib/edit';
import {
  MAX_CAPO, MAX_TEMPO, METERS, MIN_TEMPO, TUNINGS, createdHere, hasNotes, rememberSetup, retune, setCapo, setInstrument,
  setKey, setMeter, setTempo, setupOf, tuningPreset, type Instrument,
} from '../../lib/newscore';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';

export function PieceTools({ s, path }: { s: EditorSession; path: LibraryKey }) {
  const L = t().newPiece;
  void s.revision.value;
  const score = s.score;
  const track = s.trackIndex.value;
  const [open, setOpen] = useState<boolean | null>(null);
  if (!score || !score.tracks[track]) return null;
  const setup = setupOf(score, track);
  const staff = score.tracks[track].staves[0];
  const shown = open ?? !hasNotes(score);

  /** Applies a change; a change that would lose notes says how many and changes nothing. */
  const change = (fn: (sc: alphaTab.model.Score) => number | void) => {
    let lost = 0;
    const edit: Edit = (sc, sel) => {
      lost = fn(sc) || 0;
      return lost ? false : sel;
    };
    if (s.apply(edit, true)) {
      if (createdHere(path) && s.score) rememberSetup(setupOf(s.score, track));
    } else if (lost) showToast(L.lost(lost), 'warn');
  };
  const num = (e: Event) => Number((e.target as HTMLSelectElement).value);

  const preset = tuningPreset(setup.tuning);
  const presets = TUNINGS.filter((p) => p.instrument === setup.instrument);
  const names = [...setup.tuning].reverse().map((p) => t().editor.noteName(pitchName(p, 0))).join(' ');
  const meters = METERS.some(([a, b]) => a === setup.meter[0] && b === setup.meter[1]) ? METERS : [setup.meter, ...METERS];

  return (
    <details class="edit-keys-box edit-piece" open={shown} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary title={L.sectionTitle}>
        <h2>{L.section}</h2>
      </summary>
      <div class="edit-piece-fields">
        <TextField label={L.title} value={score.title} onCommit={(v) => change((sc) => void (sc.title = v))} />
        <TextField label={L.artist} value={score.artist} placeholder={L.optional} onCommit={(v) => change((sc) => void (sc.artist = v))} />
        {staff.isStringed && (
          <>
            <label>
              <span>{L.instrument}</span>
              <select value={setup.instrument} onChange={(e) => change((sc) => setInstrument(sc, track, (e.target as HTMLSelectElement).value as Instrument))}>
                <option value="guitar">{L.instruments.guitar}</option>
                <option value="bass">{L.instruments.bass}</option>
              </select>
            </label>
            <label>
              <span>{L.tuning}</span>
              <select
                value={preset?.id ?? ''}
                title={names}
                onChange={(e) => {
                  const p = TUNINGS.find((x) => x.id === (e.target as HTMLSelectElement).value);
                  if (p) change((sc) => retune(sc, track, p.pitches));
                }}
              >
                {!preset && <option value="">{`${L.ownTuning}: ${names}`}</option>}
                {presets.map((p) => (
                  <option value={p.id}>{`${L.tunings[p.id]} · ${[...p.pitches].reverse().map((x) => t().editor.noteName(pitchName(x, 0))).join(' ')}`}</option>
                ))}
              </select>
            </label>
            <label>
              <span>{L.capo}</span>
              <select value={setup.capo} onChange={(e) => change((sc) => setCapo(sc, track, num(e)))}>
                {Array.from({ length: MAX_CAPO + 1 }, (_, i) => (
                  <option value={i}>{i ? String(i) : L.noCapo}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <label>
          <span>{L.key}</span>
          <select value={setup.key} onChange={(e) => change((sc) => setKey(sc, num(e)))}>
            {Array.from({ length: 15 }, (_, i) => i - 7).map((k) => (
              <option value={k}>{L.keyName(k)}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{L.meter}</span>
          <select
            value={setup.meter.join('/')}
            onChange={(e) => {
              const [a, b] = (e.target as HTMLSelectElement).value.split('/').map(Number);
              change((sc) => setMeter(sc, a, b));
            }}
          >
            {meters.map(([a, b]) => (
              <option value={`${a}/${b}`}>{`${a}/${b}`}</option>
            ))}
          </select>
        </label>
        <NumberField label={L.tempo} value={setup.tempo} min={MIN_TEMPO} max={MAX_TEMPO} onCommit={(v) => change((sc) => setTempo(sc, v))} />
        <p class="muted small">{L.fromStart}</p>
      </div>
    </details>
  );
}

/** A text field that changes the piece when it loses focus or on Enter (not on every key). */
function TextField({ label, value, placeholder, onCommit }: { label: string; value: string; placeholder?: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => v.trim() !== value && onCommit(v.trim());
  return (
    <label>
      <span>{label}</span>
      <input
        value={v}
        placeholder={placeholder}
        onInput={(e) => setV((e.target as HTMLInputElement).value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      />
    </label>
  );
}

export function NumberField({ label, value, min, max, onCommit }: { label: string; value: number; min: number; max: number; onCommit: (v: number) => void }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const commit = () => {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < min || n > max) return setV(String(value));
    if (n !== value) onCommit(n);
  };
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={v}
        onInput={(e) => setV((e.target as HTMLInputElement).value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      />
    </label>
  );
}
