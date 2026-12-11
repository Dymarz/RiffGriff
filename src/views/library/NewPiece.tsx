// "+ New" in the library: a small popover (title, instrument or the last used settings, folder) that creates an
// empty piece and opens it in the editor. Everything else is set in the editor's "Piece" section.
import { useEffect, useRef, useState } from 'preact/hooks';
import { createTabFile, existingPaths, files, folder } from '../../lib/store';
import {
  NEW_BARS, defaultSetup, foldersOf, lastUsed, newFilePath, newScoreFile, rememberSetup, sameSetup, type Instrument, type Setup,
} from '../../lib/newscore';
import { editHref } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { useDismiss } from '../hooks';

type Choice = Instrument | 'last';

export function NewPiece() {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const L = t().newPiece;
  return (
    <div class="new-piece" ref={ref}>
      <button class={open ? 'active' : ''} onClick={() => setOpen(!open)} aria-expanded={open} title={L.buttonTitle}>
        {L.button}
      </button>
      {open && <NewPieceForm onDone={() => setOpen(false)} />}
    </div>
  );
}

/** A short description of a setup: "Guitar · 3/4 · 90". */
export function setupLabel(s: Setup): string {
  return `${t().newPiece.instruments[s.instrument]} · ${s.meter[0]}/${s.meter[1]} · ${s.tempo}`;
}

function NewPieceForm({ onDone }: { onDone: () => void }) {
  const L = t().newPiece;
  const last = lastUsed();
  // "Last used" only where it differs from a plain guitar or bass.
  const lastSetup = last.setup && !sameSetup(last.setup, defaultSetup(last.setup.instrument)) ? last.setup : null;
  const folders = foldersOf(files.value.keys());
  const [title, setTitle] = useState('');
  const [choice, setChoice] = useState<Choice>(lastSetup ? 'last' : (last.setup?.instrument ?? 'guitar'));
  const [dir, setDir] = useState(folders.includes(last.folder) ? last.folder : '');
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  // The library's search field has autoFocus too: take the focus over once open.
  useEffect(() => titleRef.current?.focus(), []);
  const setup = choice === 'last' && lastSetup ? lastSetup : defaultSetup(choice === 'last' ? 'guitar' : choice);
  const path = newFilePath(title, dir, existingPaths.value, L.untitled);
  const writable = !!folder.value?.writeFile;

  const create = async (e: Event) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const name = title.trim() || L.untitled;
      await createTabFile(path, newScoreFile(setup, name));
      rememberSetup(setup, { folder: dir, path });
      onDone();
      location.hash = editHref(path);
    } catch (err) {
      showToast(L.error((err as Error).message), 'error');
      setBusy(false);
    }
  };

  const chip = (c: Choice, label: string, title?: string) => (
    <button type="button" class={choice === c ? 'active' : ''} aria-pressed={choice === c} title={title} onClick={() => setChoice(c)}>
      {label}
    </button>
  );

  return (
    <form class="new-piece-popover" aria-label={L.buttonTitle} onSubmit={create}>
      <label>
        {L.title}
        <input ref={titleRef} value={title} placeholder={L.untitled} onInput={(e) => setTitle((e.target as HTMLInputElement).value)} />
      </label>
      <div class="new-piece-field">
        <span>{L.instrument}</span>
        <div class="chips" role="group" aria-label={L.instrument}>
          {chip('guitar', L.instruments.guitar)}
          {chip('bass', L.instruments.bass)}
          {lastSetup && chip('last', L.last(setupLabel(lastSetup)), L.lastTitle)}
        </div>
      </div>
      {folders.length > 1 && (
        <label>
          {L.folder}
          <select value={dir} onChange={(e) => setDir((e.target as HTMLSelectElement).value)}>
            {folders.map((f) => (
              <option value={f}>{f || L.topFolder}</option>
            ))}
          </select>
        </label>
      )}
      <p class="muted small">{L.summary(path.split('/').pop()!, `${setup.meter[0]}/${setup.meter[1]}`, setup.tempo, NEW_BARS)}</p>
      {!writable && <p class="muted small">{L.readOnly}</p>}
      <div class="new-piece-actions">
        <button type="submit" class="primary" disabled={busy}>
          {L.create}
        </button>
      </div>
    </form>
  );
}
