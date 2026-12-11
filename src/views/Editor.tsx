// Notation editor for a tab file (#/edit/<path>): one track rendered by alphaTab, a selected note or rest that
// keys and the toolbar change, an undo history, and saving back into the folder (or a download). The model
// operations are in lib/edit.ts, the session (render, selection, history) in lib/editor.ts.
import { useEffect, useRef, useState } from 'preact/hooks';
import { displayTitle, isTabFile, type LibraryKey } from '../lib/library';
import { files, folder, library, saveTabFile } from '../lib/store';
import { editHref, songHref } from '../lib/router';
import { EditorSession, type Edit } from '../lib/editor';
import {
  DURATIONS, addNote, beatAt, deleteAt, insertRest, keyAt, letterPitch, middlePitch, neighbour, noteAt, pitchOf,
  setDuration, setPitch, stepPitch, toggleDot,
} from '../lib/edit';
import { type EditAction, editAction } from '../lib/editkeys';
import { NOTATION_VIEWS } from '../lib/notationView';
import { showToast } from '../lib/toast';
import { t } from '../lib/i18n';
import { PHONE, useMedia } from './hooks';
import { EditorPanel } from './editor/Panel';

export function EditorView({ path }: { path: LibraryKey }) {
  const L = t().editor;
  const phone = useMedia(PHONE);
  const file = files.value.get(path);
  const song = library.value.songs[path];
  const scrollRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<EditorSession | null>(null);
  const [saving, setSaving] = useState(false);
  const usable = !!file && !phone && isTabFile(path);

  useEffect(() => {
    if (!usable || !hostRef.current || !scrollRef.current || !overlayRef.current) return;
    const s = new EditorSession(hostRef.current, scrollRef.current, overlayRef.current);
    setSession(s);
    let live = true;
    file!
      .getFile()
      .then((f) => f.arrayBuffer())
      .then((buf) => live && s.load(new Uint8Array(buf)))
      .catch((e: Error) => (s.error.value = e.message));
    return () => {
      live = false;
      s.destroy();
    };
  }, [usable, file]);

  const dirty = session?.dirty.value ?? false;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = async () => {
    if (!session || saving || session.loading.value) return;
    setSaving(true);
    try {
      const r = await saveTabFile(path, session.bytes());
      session.markSaved();
      const name = r.path.split('/').pop()!;
      showToast(r.downloaded ? L.downloaded(name) : r.path === path ? L.saved(name) : L.savedAs(name));
      // A new .gp file next to an older format: keep editing that one (it holds the changes now).
      if (!r.downloaded && r.path !== path) location.hash = editHref(r.path);
    } catch (e) {
      showToast(L.saveError((e as Error).message), 'error');
    } finally {
      setSaving(false);
    }
  };

  const run = (a: EditAction) => {
    if (!session) return;
    if (a === 'undo') return session.undo();
    if (a === 'redo') return session.redo();
    if (a === 'save') return void save();
    const score = session.score;
    const sel = session.selection.value;
    if (!score || !sel) return;
    if (a === 'prev' || a === 'next') return session.select(neighbour(score, sel, a === 'next' ? 1 : -1) ?? sel);
    if (!session.apply(edits(a)) && (a === 'up' || a === 'down' || a === 'semiUp' || a === 'semiDown' || typeof a === 'object' && 'letter' in a)) {
      showToast(L.cantPlay, 'warn');
    }
  };

  useEffect(() => {
    if (!session) return;
    const onKey = (e: KeyboardEvent) => {
      const a = editAction(e);
      if (a === null) return;
      e.preventDefault();
      run(a);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!song || !file) {
    return (
      <div class="page narrow">
        <h1>{t().song.notFound}</h1>
        <p>
          <code>{path}</code> {t().song.notInFolder} <a href="#/library">{t().song.backToLibrary}</a>
        </p>
      </div>
    );
  }
  if (!usable) {
    return (
      <div class="page narrow">
        <h1>{displayTitle(path, song)}</h1>
        <p>{phone ? L.phone : L.notTab}</p>
        <a href={songHref(path)}>{L.backTitle}</a>
      </div>
    );
  }

  const s = session;
  const score = s?.score;
  void s?.revision.value; // re-render after each change
  const sel = s?.selection.value ?? null;
  const beat = score && sel ? beatAt(score, sel) : null;
  const canWrite = !!folder.value?.writeFile;
  const target = path.toLowerCase().endsWith('.gp') ? null : path.replace(/^.*\//, '').replace(/\.[^.]+$/, '.gp');
  const leave = (e: Event) => {
    if (dirty && !confirm(L.leaveConfirm)) e.preventDefault();
  };

  return (
    <div class="song editor">
      <div class="song-head">
        <a href={songHref(path)} class="back" title={L.backTitle} aria-label={L.backTitle} onClick={leave}>
          <span aria-hidden="true">←</span>
        </a>
        <div class="song-title">
          <h1>{displayTitle(path, song)}</h1>
          {score && sel && <span class="muted">{L.bar(sel.bar + 1, score.masterBars.length)}</span>}
          {dirty && <span class="edit-unsaved">{L.unsaved}</span>}
        </div>
        <div class="edit-actions">
          <button onClick={() => s?.undo()} disabled={!s?.canUndo.value} title={L.undoTitle}>
            {L.undo}
          </button>
          <button onClick={() => s?.redo()} disabled={!s?.canRedo.value} title={L.redoTitle}>
            {L.redo}
          </button>
          <button
            class="primary"
            onClick={() => void save()}
            disabled={!s || saving || s.loading.value}
            title={!canWrite ? L.downloadTitle : target ? L.saveAsTitle(target) : L.saveTitle}
          >
            {saving ? L.saving : canWrite ? L.save : L.download}
          </button>
        </div>
      </div>

      <div class="edit-toolbar" role="toolbar" aria-label={L.keys}>
        {s?.hasStrings.value && (
          <div class="segmented" role="group" aria-label={L.view}>
            {NOTATION_VIEWS.map((v) => (
              <button key={v} class={v === s.view.value ? 'active' : ''} aria-pressed={v === s.view.value} onClick={() => s.setView(v)}>
                {t().song.notationViews[v]}
              </button>
            ))}
          </div>
        )}
        {s && s.tracks.value.length > 1 && (
          <label class="sound-select">
            <span class="muted">{L.track}</span>
            <select value={s.trackIndex.value} onChange={(e) => s.setTrack(Number((e.target as HTMLSelectElement).value))}>
              {s.tracks.value.map((name, i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <span class="edit-sep" />
        <div class="segmented" role="group">
          {DURATIONS.map((d, i) => (
            <button
              key={d}
              class={beat?.duration === d ? 'active' : ''}
              aria-pressed={beat?.duration === d}
              disabled={!beat}
              title={L.durationTitle(L.durations[i], i + 1)}
              onClick={() => run({ duration: i })}
            >
              {L.durationShort[i]}
            </button>
          ))}
        </div>
        <button class={beat && beat.dots > 0 ? 'active' : ''} aria-pressed={!!beat && beat.dots > 0} disabled={!beat} title={L.dotTitle} onClick={() => run('dot')}>
          {L.dot}
        </button>
        <span class="edit-sep" />
        <button disabled={!beat} title={L.up} aria-label={L.up} onClick={() => run('up')}>▲</button>
        <button disabled={!beat} title={L.down} aria-label={L.down} onClick={() => run('down')}>▼</button>
        <button disabled={!beat} title={L.sharp} aria-label={L.sharp} onClick={() => run('semiUp')}>♯</button>
        <button disabled={!beat} title={L.flat} aria-label={L.flat} onClick={() => run('semiDown')}>♭</button>
        <span class="edit-sep" />
        <button disabled={!beat} title={L.insertTitle} onClick={() => run('insert')}>{L.insert}</button>
        <button disabled={!beat} title={L.deleteTitle} onClick={() => run('delete')}>{L.delete}</button>
      </div>

      <div class="song-body">
        <div class="score-scroll" ref={scrollRef}>
          {(!s || s.loading.value) && <div class="overlay">{L.loading}</div>}
          {s?.error.value && <div class="notice error">{t().song.error(s.error.value)}</div>}
          <div class="edit-surface">
            <div ref={hostRef} class="score" />
            <div ref={overlayRef} class="edit-overlay" aria-hidden="true" />
          </div>
        </div>
        {s && <EditorPanel s={s} />}
      </div>
    </div>
  );
}

/** The model change behind each editing action (moving the selection is not one). */
function edits(a: Exclude<EditAction, 'prev' | 'next' | 'undo' | 'redo' | 'save'>): Edit {
  return (score, sel) => {
    const beat = beatAt(score, sel)!;
    const staff = beat.voice.bar.staff;
    const note = noteAt(score, sel);
    const key = keyAt(score, sel.bar);
    /** Sets the selected note's pitch, or types a note into a rest. */
    const toPitch = (pitch: number) => {
      if (!note) {
        const n = addNote(beat, pitch);
        return n ? { ...sel, note: beat.notes.indexOf(n) } : false;
      }
      return setPitch(note, pitch) ? { ...sel, note: beat.notes.indexOf(note) } : false;
    };
    if (typeof a === 'object') {
      if ('duration' in a) {
        setDuration(beat, DURATIONS[a.duration]);
        return sel;
      }
      return toPitch(letterPitch(a.letter, note ? pitchOf(note) : middlePitch(staff), key));
    }
    switch (a) {
      case 'up':
      case 'down':
      case 'semiUp':
      case 'semiDown': {
        const dir = a === 'up' || a === 'semiUp' ? 1 : -1;
        const from = note ? pitchOf(note) : middlePitch(staff) - dir;
        return toPitch(stepPitch(from, dir, key, a === 'up' || a === 'down'));
      }
      case 'dot':
        toggleDot(beat);
        return sel;
      case 'delete':
        return !note && beat.voice.beats.length <= 1 ? false : deleteAt(score, sel);
      case 'insert':
        return insertRest(score, sel);
    }
  };
}
