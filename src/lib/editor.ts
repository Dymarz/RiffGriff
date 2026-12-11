// The notation editor's session: renders one track with alphaTab (no player), keeps the selection, applies
// edits from edit.ts and keeps an undo history of the file as it would be saved (Guitar Pro 7 bytes).
import * as alphaTab from '@coderline/alphatab';
import { computed, signal } from '@preact/signals';
import { type BarProblem, type NoteRef, barProblems, beatAt, importScore, noteAt, refOfBeat, refOfNote, roundTrip } from './edit';
import { type NotationView, staffVisibility } from './notationView';

type Score = alphaTab.model.Score;

/** An edit: changes the score in place and returns the new selection, or false if nothing could be done. */
export type Edit = (score: Score, sel: NoteRef) => NoteRef | false;

const HISTORY_LIMIT = 200;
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
  /** Bumped after each change, so views that read the score re-render. */
  readonly revision = signal(0);
  private readonly history = signal<Uint8Array[]>([]);
  private readonly pos = signal(-1);
  private readonly savedPos = signal(0);
  readonly canUndo = computed(() => this.pos.value > 0);
  readonly canRedo = computed(() => this.pos.value < this.history.value.length - 1);
  /** Changed since loading or the last save. */
  readonly dirty = computed(() => this.pos.value !== this.savedPos.value);

  score: Score | null = null;
  private lastPointer: { x: number; y: number } | null = null;
  private readonly onPointerDown = (e: PointerEvent) => {
    const surface = this.container.querySelector('.at-surface') ?? this.container;
    const r = surface.getBoundingClientRect();
    this.lastPointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  constructor(
    private readonly container: HTMLElement,
    scrollElement: HTMLElement,
    private readonly overlay: HTMLElement,
  ) {
    const base = document.baseURI;
    this.api = new alphaTab.AlphaTabApi(container, {
      core: { fontDirectory: new URL('font/', base).href, includeNoteBounds: true },
      display: { layoutMode: alphaTab.LayoutMode.Page, scale: 1.1 },
      player: { playerMode: alphaTab.PlayerMode.Disabled, scrollElement },
    });
    container.addEventListener('pointerdown', this.onPointerDown, true);
    // The bounds lookup (where each note is drawn) is ready only after the whole render.
    this.api.postRenderFinished.on(() => {
      this.loading.value = false;
      this.drawSelection();
    });
    this.api.error.on((e) => (this.error.value = e.message));
    this.api.beatMouseDown.on((beat) => this.pick(beat));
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

  /** Applies an edit to the selection. False if there is no selection or the edit refused. */
  apply(edit: Edit): boolean {
    const score = this.score;
    const sel = this.selection.value;
    if (!score || !sel) return false;
    let next = edit(score, sel);
    if (next === false) return false;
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

  setView(v: NotationView) {
    this.view.value = v;
    if (this.score) this.show(this.score, this.selection.value);
  }

  destroy() {
    this.container.removeEventListener('pointerdown', this.onPointerDown, true);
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
    }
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
