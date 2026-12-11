// The notation editor's session: renders one track with alphaTab (no player), keeps the selection, applies
// edits from edit.ts and keeps an undo history of the file as it would be saved (Guitar Pro 7 bytes).
import * as alphaTab from '@coderline/alphatab';
import { computed, signal } from '@preact/signals';
import { type BarProblem, type NoteRef, barProblems, beatAt, importScore, noteAt, refOfBeat, refOfNote, roundTrip, writeNote } from './edit';
import { type Spot, spotAt } from './editplace';
import { type NotationView, staffVisibility } from './notationView';

type Score = alphaTab.model.Score;

/** An edit: changes the score in place and returns the new selection, or false if it couldn't be done (the score is then
 * reloaded from the history, so an edit may give up halfway). */
export type Edit = (score: Score, sel: NoteRef) => NoteRef | false;

const HISTORY_LIMIT = 200;
/** Notation sizes of the editor (alphaTab's display scale) and where the chosen one is kept (per device). */
export const EDIT_SCALES = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5];
const SCALE_KEY = 'riffgriff.editScoreScale';
const DEFAULT_SCALE = 1.1;

function loadScale(): number {
  try {
    const v = Number(localStorage.getItem(SCALE_KEY));
    return EDIT_SCALES.includes(v) ? v : DEFAULT_SCALE;
  } catch {
    return DEFAULT_SCALE;
  }
}
/** How close (px) a click must be to a note head to pick that note over the beat alphaTab found. */
const HIT_RADIUS = 14;

export class EditorSession {
  readonly api: alphaTab.AlphaTabApi;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly selection = signal<NoteRef | null>(null);
  readonly problems = signal<BarProblem[]>([]);
  readonly tracks = signal<string[]>([]);
  readonly trackIndex = signal(0);
  readonly view = signal<NotationView>('score');
  readonly hasStrings = signal(false);
  /** Notation size (zoom), kept per device. */
  readonly scale = signal(loadScale());
  /** Bumped after each change, so views that read the score re-render. */
  readonly revision = signal(0);
  private readonly history = signal<Uint8Array[]>([]);
  private readonly pos = signal(-1);
  private readonly savedPos = signal(0);
  readonly canUndo = computed(() => this.pos.value > 0);
  readonly canRedo = computed(() => this.pos.value < this.history.value.length - 1);
  /** Changed since loading or the last save. */
  readonly dirty = computed(() => this.pos.value !== this.savedPos.value);
  /** Note input: letters and clicks write new notes (with `inputDuration`) instead of changing the selected one. */
  readonly inputMode = signal(false);
  readonly inputDuration = signal<alphaTab.model.Duration>(alphaTab.model.Duration.Quarter);
  /** Bar checking: the selected bar is framed, checked bars get a tick (`checked` is set by the view). */
  readonly checking = signal(false);
  readonly checked = signal<ReadonlySet<number>>(new Set());
  /** In note input, where a click would write a note (drawn as a ghost note). */
  readonly spot = signal<Spot | null>(null);

  score: Score | null = null;
  private lastPointer: { x: number; y: number } | null = null;
  private readonly onPointerDown = (e: PointerEvent) => {
    this.lastPointer = this.toSurface(e);
  };
  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.inputMode.value) return;
    const p = this.toSurface(e);
    const lookup = this.api.boundsLookup;
    const spot = lookup && this.score ? spotAt(lookup, this.score, this.trackIndex.value, this.selection.value, p.x, p.y) : null;
    const old = this.spot.value;
    if (spot?.pitch !== old?.pitch || spot?.at !== old?.at || spot?.insert !== old?.insert || spot?.bar !== old?.bar || spot?.x !== old?.x) {
      this.spot.value = spot;
      this.drawGhost();
    }
  };
  private readonly onPointerLeave = () => {
    this.spot.value = null;
    this.drawGhost();
  };
  private readonly onClick = () => {
    const g = this.spot.value;
    if (!this.inputMode.value || !g) return;
    const d = this.inputDuration.value;
    this.apply((score) => {
      const bar = score.tracks[this.trackIndex.value]?.staves[g.staff]?.bars[g.bar];
      const voice = bar?.voices[g.voice];
      return (voice && writeNote(voice, g.at, g.insert, g.pitch, d)) || false;
    }, true);
    this.spot.value = null;
  };

  constructor(
    private readonly container: HTMLElement,
    scrollElement: HTMLElement,
    private readonly overlay: HTMLElement,
  ) {
    const base = document.baseURI;
    this.api = new alphaTab.AlphaTabApi(container, {
      core: { fontDirectory: new URL('font/', base).href, includeNoteBounds: true },
      display: { layoutMode: alphaTab.LayoutMode.Page, scale: this.scale.peek() },
      player: { playerMode: alphaTab.PlayerMode.Disabled, scrollElement },
    });
    container.addEventListener('pointerdown', this.onPointerDown, true);
    container.addEventListener('pointermove', this.onPointerMove);
    container.addEventListener('pointerleave', this.onPointerLeave);
    container.addEventListener('click', this.onClick);
    // The bounds lookup (where each note is drawn) is ready only after the whole render.
    this.api.postRenderFinished.on(() => {
      this.loading.value = false;
      this.drawSelection();
    });
    this.api.error.on((e) => (this.error.value = e.message));
    this.api.beatMouseDown.on((beat) => !this.inputMode.value && this.pick(beat));
  }

  /** Opens a file (any format alphaTab reads); the first history entry is it as Guitar Pro 7. */
  load(bytes: Uint8Array) {
    try {
      const { score, bytes: gp } = roundTrip(importScore(bytes));
      this.history.value = [gp];
      this.pos.value = 0;
      this.savedPos.value = 0;
      this.tracks.value = score.tracks.map((tr, i) => tr.name.trim() || `${i + 1}`);
      this.hasStrings.value = score.tracks.some((tr) => tr.staves.some((s) => s.isStringed));
      this.show(score, firstNote(score, 0));
    } catch (e) {
      this.error.value = e instanceof Error ? e.message : String(e);
      this.loading.value = false;
    }
  }

  /** The file as it is now, Guitar Pro 7. */
  bytes(): Uint8Array {
    return this.history.value[this.pos.value];
  }

  markSaved() {
    this.savedPos.value = this.pos.value;
  }

  /** Applies an edit to the selection. False if there is no selection (unless `anywhere`) or the edit refused. */
  apply(edit: Edit, anywhere = false): boolean {
    const score = this.score;
    const sel = this.selection.value ?? (anywhere ? firstNote(score!, this.trackIndex.value) : null);
    if (!score || !sel) return false;
    let next = edit(score, sel);
    if (next === false) {
      // An edit may have changed the model before it gave up: go back to the last state.
      this.show(importScore(this.bytes()), sel);
      return false;
    }
    const picked = noteAt(score, next);
    const { score: fresh, bytes: gp } = roundTrip(score);
    // The file may list a chord's notes in another order: find the edited note again by its place.
    if (picked) {
      const i = beatAt(fresh, next)?.notes.findIndex((n) => sameNote(n, picked)) ?? -1;
      if (i >= 0) next = { ...next, note: i };
    }
    const kept = this.history.value.slice(0, this.pos.value + 1);
    kept.push(gp);
    const drop = Math.max(0, kept.length - HISTORY_LIMIT);
    this.history.value = kept.slice(drop);
    this.savedPos.value -= drop;
    this.pos.value = kept.length - 1 - drop;
    this.show(fresh, next);
    return true;
  }

  undo() {
    if (this.canUndo.value) this.goTo(this.pos.value - 1);
  }

  redo() {
    if (this.canRedo.value) this.goTo(this.pos.value + 1);
  }

  private goTo(pos: number) {
    this.pos.value = pos;
    const sel = this.selection.value;
    this.show(importScore(this.history.value[pos]), sel);
  }

  setInputMode(on: boolean) {
    if (on === this.inputMode.value) return;
    this.inputMode.value = on;
    const beat = this.score && this.selection.value ? beatAt(this.score, this.selection.value) : null;
    if (on && beat && [1, 2, 4, 8, 16].includes(beat.duration)) this.inputDuration.value = beat.duration;
    this.spot.value = null;
    this.drawGhost();
    this.drawSelection();
  }

  /** Selects the first note or rest of a bar (in a voice of the shown track's first staff). */
  goToBar(bar: number, voice = 0) {
    const b = this.score?.tracks[this.trackIndex.value]?.staves[0]?.bars[bar]?.voices[voice]?.beats[0];
    if (b) this.select(refOfBeat(b, b.notes.length ? 0 : -1));
  }

  setChecking(on: boolean, checked: ReadonlySet<number>) {
    this.checking.value = on;
    this.checked.value = checked;
    this.drawSelection();
  }

  select(ref: NoteRef | null) {
    this.selection.value = ref;
    this.drawSelection();
    if (ref) this.scrollToSelection();
  }

  setTrack(i: number) {
    if (!this.score || i === this.trackIndex.value) return;
    this.trackIndex.value = i;
    this.show(this.score, firstNote(this.score, i));
  }

  /** One zoom step larger (+1) or smaller (-1); the selection is redrawn after the render. */
  zoom(dir: 1 | -1) {
    const i = EDIT_SCALES.indexOf(this.scale.value);
    const next = EDIT_SCALES[Math.max(0, Math.min(EDIT_SCALES.length - 1, (i < 0 ? EDIT_SCALES.indexOf(DEFAULT_SCALE) : i) + dir))];
    if (next === this.scale.value) return;
    this.scale.value = next;
    try {
      localStorage.setItem(SCALE_KEY, String(next));
    } catch {
      /* storage unavailable: this visit only */
    }
    this.api.settings.display.scale = next;
    this.api.updateSettings();
    if (this.api.score) this.api.render();
  }

  setView(v: NotationView) {
    this.view.value = v;
    if (this.score) this.show(this.score, this.selection.value);
  }

  destroy() {
    this.container.removeEventListener('pointerdown', this.onPointerDown, true);
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.container.removeEventListener('pointerleave', this.onPointerLeave);
    this.container.removeEventListener('click', this.onClick);
    this.api.destroy();
  }

  private show(score: Score, sel: NoteRef | null) {
    this.score = score;
    const vis = staffVisibility(this.view.value);
    for (const tr of score.tracks) {
      for (const s of tr.staves) {
        if (!s.isStringed || s.isPercussion) continue;
        s.showStandardNotation = vis.standard;
        s.showTablature = vis.tab;
      }
    }
    this.problems.value = barProblems(score, this.trackIndex.value);
    this.selection.value = sel && beatAt(score, sel) ? clampNote(score, sel) : firstNote(score, this.trackIndex.value);
    this.revision.value++;
    this.api.renderScore(score, [this.trackIndex.value]);
  }

  /** A click: alphaTab finds a beat of the clicked staff; a note head of any voice near the pointer wins. */
  private pick(beat: alphaTab.model.Beat) {
    const lookup = this.api.boundsLookup;
    const p = this.lastPointer;
    let best: { note: alphaTab.model.Note; d: number } | null = null;
    if (lookup && p) {
      for (const voice of beat.voice.bar.voices) {
        for (const b of voice.beats) {
          for (const bb of lookup.findBeats(b) ?? []) {
            for (const nb of bb.notes ?? []) {
              const h = nb.noteHeadBounds;
              const d = Math.hypot(h.x + h.w / 2 - p.x, h.y + h.h / 2 - p.y);
              if (d <= HIT_RADIUS && (!best || d < best.d)) best = { note: nb.note, d };
            }
          }
        }
      }
    }
    this.select(best ? refOfNote(best.note) : refOfBeat(beat, beat.notes.length ? 0 : -1));
  }

  private drawSelection() {
    this.overlay.replaceChildren();
    const score = this.score;
    const sel = this.selection.value;
    const lookup = this.api.boundsLookup;
    if (!score || !sel || !lookup) return;
    const beat = beatAt(score, sel);
    if (!beat) return;
    const note = noteAt(score, sel);
    for (const bb of lookup.findBeats(beat) ?? []) {
      // The lookup's notes may be copies (rendering runs in a worker): compare by place in the beat.
      const nb = note ? bb.notes?.find((n) => n.note.index === note.index) : null;
      const r = nb ? nb.noteHeadBounds : bb.visualBounds;
      const el = document.createElement('div');
      el.className = nb ? 'edit-sel' : 'edit-sel edit-sel-rest';
      el.style.left = `${r.x - 4}px`;
      el.style.top = `${r.y - 4}px`;
      el.style.width = `${r.w + 8}px`;
      el.style.height = `${r.h + 8}px`;
      this.overlay.append(el);
      if (this.inputMode.value) {
        // The caret: typed notes go in after the selection (or into the selected rest).
        const caret = document.createElement('div');
        caret.className = 'edit-caret';
        const v = bb.visualBounds;
        caret.style.left = `${nb || beat.notes.length ? v.x + v.w + 4 : v.x - 4}px`;
        caret.style.top = `${v.y - 12}px`;
        caret.style.height = `${v.h + 24}px`;
        this.overlay.append(caret);
      }
    }
    if (this.checking.value) this.drawCheck(lookup, sel.bar);
    this.drawGhost();
  }

  /** The selected bar framed, a tick on each checked bar. Drawn after the selection (it scrolls to the first child). */
  private drawCheck(lookup: alphaTab.rendering.BoundsLookup, current: number) {
    const checked = this.checked.value;
    for (const sys of lookup.staffSystems) {
      for (const mb of sys.bars) {
        // The staff's bar, not the master bar: that one also spans tempo marks and texts above the staff.
        const r = mb.bars[0]?.visualBounds ?? mb.visualBounds;
        if (mb.index === current) {
          const el = document.createElement('div');
          el.className = 'edit-bar';
          el.style.left = `${r.x}px`;
          el.style.top = `${r.y - 14}px`;
          el.style.width = `${r.w}px`;
          el.style.height = `${(mb.visualBounds.y + mb.visualBounds.h) - r.y + 28}px`;
          this.overlay.append(el);
        }
        if (checked.has(mb.index)) {
          const ok = document.createElement('div');
          ok.className = 'edit-bar-ok';
          ok.textContent = '✓';
          ok.style.left = `${r.x + r.w - 16}px`;
          ok.style.top = `${r.y - 22}px`;
          this.overlay.append(ok);
        }
      }
    }
  }

  private drawGhost() {
    this.overlay.querySelector('.edit-ghost')?.remove();
    const g = this.spot.value;
    if (!g || !this.inputMode.value) return;
    const el = document.createElement('div');
    el.className = 'edit-ghost';
    el.style.left = `${g.x - g.half * 1.3}px`;
    el.style.top = `${g.y - g.half}px`;
    el.style.width = `${g.half * 2.6}px`;
    el.style.height = `${g.half * 2}px`;
    this.overlay.append(el);
  }

  private toSurface(e: PointerEvent) {
    const surface = this.container.querySelector('.at-surface') ?? this.container;
    const r = surface.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private scrollToSelection() {
    requestAnimationFrame(() => this.overlay.firstElementChild?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  }
}

function firstNote(score: Score, track: number): NoteRef | null {
  const staff = score.tracks[track]?.staves[0];
  for (const bar of staff?.bars ?? []) {
    for (const b of bar.voices[0]?.beats ?? []) {
      if (!b.isEmpty) return refOfBeat(b, b.notes.length ? 0 : -1);
    }
  }
  return null;
}

/** The same place after a change: the note index may have to shrink (a chord lost a note). */
function clampNote(score: Score, r: NoteRef): NoteRef {
  const n = beatAt(score, r)!.notes.length;
  return { ...r, note: n === 0 ? -1 : Math.min(Math.max(r.note, 0), n - 1) };
}

function sameNote(a: alphaTab.model.Note, b: alphaTab.model.Note): boolean {
  return a.isStringed ? a.string === b.string && a.fret === b.fret : a.octave === b.octave && a.tone === b.tone;
}
