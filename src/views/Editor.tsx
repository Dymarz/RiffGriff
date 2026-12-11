// Notation editor for a tab file (#/edit/<path>): one track rendered by alphaTab, a selected note or rest that
// keys and the toolbar change, an undo history, and saving back into the folder (or a download). The model
// operations are in lib/edit.ts, the session (render, selection, history) in lib/editor.ts.
import { useEffect, useRef, useState } from 'preact/hooks';
import { displayTitle, isTabFile, type LibraryKey } from '../lib/library';
import { files, folder, library, saveTabFile } from '../lib/store';
import { patchSong } from '../lib/actions';
import { moveSongBars } from '../lib/barmap';
import { type BarAction, barAction } from './editor/barAction';
import { voiceAction } from './editor/voiceAction';
import { currentTuplet, tupletAction } from './editor/tupletAction';
import { arcAction } from './editor/arcAction';
import { tupletRests } from '../lib/tuplets';
import { fitLength } from '../lib/voices';
import { editHref, songHref } from '../lib/router';
import { EditorSession, type Edit } from '../lib/editor';
import { canRememberFiles, loadLocalOriginal } from '../lib/originalfiles';
import type * as alphaTab from '@coderline/alphatab';

type Duration = alphaTab.model.Duration;
import {
  DURATIONS, addNote, beatAt, deleteAt, insertRest, keyAt, letterPitch, middlePitch, moveToString, neighbour, noteAt,
  needsNewBar, pitchBefore, pitchName, pitchOf, setDuration, setPitch, stepPitch, stringChoices, toggleDot, typeNote,
} from '../lib/edit';
import { insertEmptyBars } from '../lib/bars';
import { createdHere, hasNotes } from '../lib/newscore';
import { type EditAction, editAction } from '../lib/editkeys';
import { NOTATION_VIEWS } from '../lib/notationView';
import { showToast } from '../lib/toast';
import { t } from '../lib/i18n';
import { PHONE, useMedia } from './hooks';
import { EditorPanel, EditorRail } from './editor/Panel';
import { OriginalPane } from './editor/Original';
import { CheckStrip, useBarCheck } from './editor/CheckStrip';

/** Side panel open or folded, per device. */
const PANEL_KEY = 'riffgriff.editPanel';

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
  /** Title and artist in the file as last loaded or saved: the library takes changed ones over on saving. */
  const fileMeta = useRef<{ title: string; artist: string } | null>(null);
  const [showOriginal, setShowOriginal] = useState(() => !!song?.original);
  // Files remembered from outside the folder (this device) open the original too.
  useEffect(() => {
    const f = folder.value;
    if (song?.original || !f || !canRememberFiles()) return;
    let live = true;
    loadLocalOriginal(f, path)
      .then((o) => live && o?.handles?.length && setShowOriginal(true))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [path]);
  const [panelOpen, setPanelOpen] = useState(() => localStorage.getItem(PANEL_KEY) !== 'folded');
  const foldPanel = (open: boolean) => {
    setPanelOpen(open);
    localStorage.setItem(PANEL_KEY, open ? 'open' : 'folded');
  };
  const usable = !!file && !phone && isTabFile(path);
  const check = useBarCheck(path, session);

  useEffect(() => {
    if (!usable || !hostRef.current || !scrollRef.current || !overlayRef.current) return;
    const s = new EditorSession(hostRef.current, scrollRef.current, overlayRef.current);
    setSession(s);
    if (import.meta.env.DEV) (window as unknown as { __editor: EditorSession }).__editor = s; // for browser tests
    let live = true;
    file!
      .getFile()
      .then((f) => f.arrayBuffer())
      .then((buf) => {
        if (!live) return;
        s.load(new Uint8Array(buf));
        fileMeta.current = s.score ? { title: s.score.title, artist: s.score.artist } : null;
      })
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
    // Nothing changed: the button is off; Ctrl+S says so instead of writing the same file again.
    if (!session.dirty.value) return showToast(L.nothingToSave);
    setSaving(true);
    try {
      session.tidy();
      const map = session.barMap();
      const ticks = session.pendingTickBars();
      const r = await saveTabFile(path, session.bytes(), !createdHere(path));
      session.markSaved();
      const name = r.path.split('/').pop()!;
      let note = '';
      // The file in the folder changed: checked bars, sections and the loop follow its bars.
      const entry = library.value.songs[path];
      if (!r.downloaded && r.path === path && entry && (map || ticks)) {
        const moved = map ? moveSongBars(entry, map, ticks ?? undefined) : { patch: { checkedBars: ticks! }, removed: 0 };
        patchSong(path, moved.patch);
        if (moved.removed) note = ` ${L.bars.sectionsRemoved(moved.removed)}`;
      }
      // Title or artist changed in the "Piece" section: the library shows the new ones, unless it has its own.
      const sc = session.score;
      const before = fileMeta.current;
      const saved = library.value.songs[r.path];
      if (!r.downloaded && sc && before && saved) {
        const patch: { title?: string; artist?: string } = {};
        if (sc.title !== before.title && (saved.title ?? '') === before.title) patch.title = sc.title || undefined;
        if (sc.artist !== before.artist && (saved.artist ?? '') === before.artist) patch.artist = sc.artist || undefined;
        if (Object.keys(patch).length) patchSong(r.path, patch);
      }
      if (sc) fileMeta.current = { title: sc.title, artist: sc.artist };
      showToast((r.downloaded ? L.downloaded(name) : r.path === path ? L.saved(name) : L.savedAs(name)) + note);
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
    if (a === 'input') return session.setInputMode(!session.inputMode.value);
    if (a === 'escape') {
      if (session.addNext.value) return void (session.addNext.value = false);
      return void (session.unmark() || session.setInputMode(false));
    }
    // "+ Note" in the panel: the letter adds to the chord.
    if (typeof a === 'object' && 'letter' in a && session.addNext.value) {
      session.addNext.value = false;
      a = { ...a, add: true };
    }
    if (a === 'extendPrev' || a === 'extendNext') return session.extend(a === 'extendNext' ? 1 : -1, false);
    if (a === 'extendBarPrev' || a === 'extendBarNext') return session.extend(a === 'extendBarNext' ? 1 : -1, true);
    if (a === 'switchVoice') return void voiceAction(session, 'switch');
    if (a === 'noteToVoice') return void voiceAction(session, 'move');
    if (a === 'tie' || a === 'slur') return arcAction(session, a);
    if (a === 'tuplet') {
      if (session.inputMode.value) return void (session.inputTuplet.value = session.inputTuplet.value ? null : 3);
      return tupletAction(session, 'toggle');
    }
    if (a === 'copy' || a === 'cut' || a === 'paste' || a === 'overwrite' || a === 'deleteBars' || a === 'barBefore' || a === 'barAfter') return barAction(session, a);
    if (a === 'original') return setShowOriginal((v) => !v);
    if (a === 'zoomIn' || a === 'zoomOut') return session.zoom(a === 'zoomIn' ? 1 : -1);
    if (a === 'check') return check.toggle();
    if (a === 'barOk' || a === 'barNotOk') return void (check.on && (a === 'barOk' ? check.ok() : check.notOk()));
    const input = session.inputMode.value;
    // In note input the length buttons and keys set the length of the next note, not of the selected one.
    if (input && typeof a === 'object' && 'duration' in a) return void (session.inputDuration.value = DURATIONS[a.duration]);
    const score = session.score;
    const sel = session.selection.value;
    if (!score || !sel) return;
    if (a === 'prev' || a === 'next') return session.select(neighbour(score, sel, a === 'next' ? 1 : -1) ?? sel);
    const pitched =
      a === 'up' || a === 'down' || a === 'semiUp' || a === 'semiDown' || a === 'octaveUp' || a === 'octaveDown' || (typeof a === 'object' && 'letter' in a);
    // Typing on at the end of the full last bar: a new bar first, the note goes into it.
    if (input && typeof a === 'object' && 'letter' in a && !a.add && needsNewBar(score, sel)) {
      session.restructure((sc) => insertEmptyBars(sc, sc.masterBars.length));
    }
    if (session.apply(edits(a, input ? session.inputDuration.value : null, input ? session.inputTuplet.value : null))) return;
    if (pitched) showToast(L.cantPlay, 'warn');
    else if (sel.voice > 0 && (a === 'dot' || (typeof a === 'object' && 'duration' in a))) showToast(L.noRoom, 'warn');
  };

  useEffect(() => {
    if (!session) return;
    const onKey = (e: KeyboardEvent) => {
      const a = editAction(e);
      if (a === null) return;
      // Text marked on the page (e.g. in the panel) is copied as usual.
      if ((a === 'copy' || a === 'cut') && window.getSelection()?.toString()) return;
      e.preventDefault();
      run(a);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // A new piece in a folder the app can't write to has a file in this tab but no library entry: editable all the same.
  if (!file) {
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
  const input = s?.inputMode.value ?? false;
  const tupletOn = input ? !!s?.inputTuplet.value : !!s && !!beat && currentTuplet(s) !== null;
  const spot = s?.spot.value;
  const target = path.toLowerCase().endsWith('.gp') ? null : path.replace(/^.*\//, '').replace(/\.[^.]+$/, '.gp');
  const leave = (e: Event) => {
    if (dirty && !confirm(L.leaveConfirm)) e.preventDefault();
  };

  return (
    <div class="song editor">
      <div class="song-head">
        <a href={song ? songHref(path) : '#/library'} class="back" title={L.backTitle} aria-label={L.backTitle} onClick={leave}>
          <span aria-hidden="true">←</span>
        </a>
        <div class="song-title">
          <h1>{displayTitle(path, song)}</h1>
          {score && sel && <span class="muted">{L.bar(sel.bar + 1, score.masterBars.length)}</span>}
          {dirty && <span class="edit-unsaved">{L.unsaved}</span>}
        </div>
        <div class="edit-actions">
          <button class={showOriginal ? 'active' : ''} aria-pressed={showOriginal} title={L.originalTitle} onClick={() => setShowOriginal((v) => !v)}>
            {L.originalButton}
          </button>
          <button class={check.on ? 'active' : ''} aria-pressed={check.on} title={L.check.toggleTitle} onClick={check.toggle}>
            {L.check.toggle}
          </button>
          <span class="edit-sep" />
          <button onClick={() => s?.undo()} disabled={!s?.canUndo.value} title={L.undoTitle}>
            {L.undo}
          </button>
          <button onClick={() => s?.redo()} disabled={!s?.canRedo.value} title={L.redoTitle}>
            {L.redo}
          </button>
          <button
            class="primary"
            onClick={() => void save()}
            disabled={!s || saving || s.loading.value || !dirty}
            title={!dirty ? L.nothingToSave : !canWrite ? L.downloadTitle : target ? L.saveAsTitle(target) : L.saveTitle}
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
        <button
          class={`edit-input-toggle ${input ? 'active' : ''}`}
          aria-pressed={input}
          disabled={!s || s.loading.value}
          title={L.inputTitle}
          onClick={() => run('input')}
        >
          ✎ {L.input}
        </button>
        {s && sel && (
          <div class="segmented edit-voices" role="group" aria-label={L.voiceGroup}>
            {[0, 1].map((v) => (
              <button
                key={v}
                class={sel.voice === v ? 'active' : ''}
                aria-pressed={sel.voice === v}
                title={L.voiceTitle(v + 1)}
                onClick={() => voiceAction(s, 'switch', v)}
              >
                {L.voiceShort(v + 1)}
              </button>
            ))}
          </div>
        )}
        <div class="segmented" role="group" aria-label={input ? L.inputLength : L.length}>
          {DURATIONS.map((d, i) => (
            <button
              key={d}
              class={(input ? s?.inputDuration.value : beat?.duration) === d ? 'active' : ''}
              aria-pressed={(input ? s?.inputDuration.value : beat?.duration) === d}
              disabled={!beat && !input}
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
        <button
          aria-pressed={tupletOn}
          disabled={!beat && !input}
          title={input ? L.tupletInputTitle : L.tupletTitle}
          aria-label={L.tuplet}
          class={`edit-tuplet-btn ${tupletOn ? 'active' : ''}`}
          onClick={() => run('tuplet')}
        >
          <span class="tuplet-glyph" aria-hidden="true">3</span>
        </button>
        <span class="edit-sep" />
        <button disabled={!beat} title={L.up} aria-label={L.up} onClick={() => run('up')}>▲</button>
        <button disabled={!beat} title={L.down} aria-label={L.down} onClick={() => run('down')}>▼</button>
        <button disabled={!beat} title={L.sharp} aria-label={L.sharp} onClick={() => run('semiUp')}>♯</button>
        <button disabled={!beat} title={L.flat} aria-label={L.flat} onClick={() => run('semiDown')}>♭</button>
        <span class="edit-sep" />
        <button disabled={!beat} title={L.insertTitle} onClick={() => run('insert')}>{L.insert}</button>
        <button disabled={!beat} title={L.deleteTitle} onClick={() => run('delete')}>{L.delete}</button>
        {s && (
          <span class="edit-zoom" role="group" aria-label={t().song.notationSize}>
            <button onClick={() => s.zoom(-1)} aria-label={t().song.notationSmaller} title={L.zoomTitle(false)}>−</button>
            <span class="muted" aria-live="polite">{Math.round(s.scale.value * 100)} %</span>
            <button onClick={() => s.zoom(1)} aria-label={t().song.notationLarger} title={L.zoomTitle(true)}>+</button>
          </span>
        )}
      </div>

      {check.on && s && !s.loading.value && <CheckStrip s={s} c={check} />}
      {input && s && (
        <p class="edit-input-hint" role="status">
          {L.inputHint(
            (L.durations[DURATIONS.indexOf(s.inputDuration.value as (typeof DURATIONS)[number])] ?? '') + (s.inputTuplet.value ? ` · ${L.tuplet}` : ''),
            sel ? sel.voice + 1 : 1,
          )}
          {spot && score && <strong> {L.noteName(pitchName(spot.pitch, keyAt(score, spot.bar)))}</strong>}
        </p>
      )}
      {!input && s && !s.loading.value && s.score && !hasNotes(s.score) && (
        <p class="edit-input-hint" role="status">
          {t().newPiece.hint}
        </p>
      )}
      <div class="song-body">
        {showOriginal && <OriginalPane path={path} onClose={() => setShowOriginal(false)} />}
        <div
          class={`score-scroll ${input ? 'edit-inputting' : ''}`}
          ref={scrollRef}
          onWheel={(e) => {
            // Ctrl + wheel zooms the notation (not the page).
            if (!e.ctrlKey || !s) return;
            e.preventDefault();
            s.zoom(e.deltaY < 0 ? 1 : -1);
          }}
        >
          {(!s || s.loading.value) && <div class="overlay">{L.loading}</div>}
          {s?.error.value && <div class="notice error">{t().song.error(s.error.value)}</div>}
          <div class="edit-surface">
            <div ref={hostRef} class="score" />
            <div ref={overlayRef} class="edit-overlay" aria-hidden="true" />
          </div>
        </div>
        {s && (panelOpen ? <EditorPanel s={s} path={path} onFold={() => foldPanel(false)} run={run} /> : <EditorRail s={s} onOpen={() => foldPanel(true)} />)}
      </div>
    </div>
  );
}

/**
 * The model change behind each editing action (moving the selection is not one). `input` is the length of new
 * notes while note input is on (letters then write a new note), else null (letters change the selected note).
 */
type NoteEdit = Exclude<
  EditAction,
  | 'prev' | 'next' | 'undo' | 'redo' | 'save' | 'input' | 'escape' | 'original' | 'zoomIn' | 'zoomOut' | 'check' | 'barOk'
  | 'barNotOk' | 'extendPrev' | 'extendNext' | 'extendBarPrev' | 'extendBarNext' | BarAction | 'switchVoice' | 'noteToVoice'
  | 'tuplet' | 'tie' | 'slur'
>;

function edits(a: NoteEdit, input: Duration | null, tuplet: number | null = null): Edit {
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
        // In a second voice the rests after the note make room or fill up.
        if (sel.voice > 0) return fitLength(beat, { duration: DURATIONS[a.duration], dots: beat.dots }) ? sel : false;
        setDuration(beat, DURATIONS[a.duration]);
        return sel;
      }
      const near = pitchBefore(score, sel) ?? middlePitch(staff);
      if (a.add && note) {
        // Shift + letter: one more note on the same beat (a chord), above the selected one if it's the same.
        let p = letterPitch(a.letter, pitchOf(note), key);
        while (beat.notes.some((n) => pitchOf(n) === p)) p += 12;
        const n = addNote(beat, p);
        return n ? { ...sel, note: beat.notes.indexOf(n) } : false;
      }
      if (input !== null) {
        // Typing triplets: the rest the note goes into becomes triplet rests first (the next notes fill them).
        if (tuplet) {
          const v = beat.voice;
          const free = (b: typeof beat | undefined) => !!b && (b.isEmpty || b.notes.length === 0);
          const at = free(beat) ? beat.index : free(v.beats[beat.index + 1]) ? beat.index + 1 : -1;
          if (at >= 0) tupletRests(v, at, input, tuplet);
        }
        return typeNote(score, sel, letterPitch(a.letter, near, key), input) ?? false;
      }
      return toPitch(letterPitch(a.letter, near, key));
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
      case 'octaveUp':
      case 'octaveDown':
        return note ? toPitch(pitchOf(note) + (a === 'octaveUp' ? 12 : -12)) : false;
      case 'nextString': {
        // The next string (towards the lower ones) that has this pitch, round and round.
        const choices = note ? stringChoices(note) : [];
        if (choices.length < 2) return false;
        const i = choices.findIndex((c) => c.string === note!.string);
        return moveToString(note!, choices[(i + 1) % choices.length].string) ? { ...sel, note: beat.notes.indexOf(note!) } : false;
      }
      case 'dot':
        if (sel.voice > 0) return fitLength(beat, { duration: beat.duration, dots: beat.dots ? 0 : 1 }) ? sel : false;
        toggleDot(beat);
        return sel;
      case 'delete':
        return !note && beat.voice.beats.length <= 1 ? false : deleteAt(score, sel);
      case 'insert':
        return insertRest(score, sel);
    }
    return false;
  };
}
