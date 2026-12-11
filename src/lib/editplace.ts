// Note input with the mouse: which staff position and which place in the bar the pointer is over, from alphaTab's
// bounds lookup. A bar's bounds on a notation staff start at the top line and span four spaces, so a half space is
// an eighth of their height.
import type * as alphaTab from '@coderline/alphatab';
import { type NoteRef, pitchAtStep } from './edit';

/** Where a click would write a note: the ghost note's spot and the model place. */
export interface Spot {
  /** Ghost note centre, in the score surface's pixels. */
  x: number;
  y: number;
  /** Half a staff space in pixels (size of the ghost note). */
  half: number;
  pitch: number;
  staff: number;
  bar: number;
  voice: number;
  /** Beat index: a rest there is filled, or with `insert` a new beat goes in before it. */
  at: number;
  insert: boolean;
  /** Over the notes of a beat: the note joins them (a chord) instead. */
  chord: boolean;
  /** A voice with nothing in this bar yet: the time (ticks from the bar start) of the first voice's beat there. */
  time?: number;
}

/** How far above and below the staff (in half spaces) the pointer still means a pitch: up to four ledger lines. */
const LEDGER_STEPS = 9;
/** Pixels around a rest that still count as "on" it. */
const REST_SLACK = 8;
/** Pixels around a beat's note heads that still count as "on" its chord. */
const CHORD_SLACK = 3;

export function spotAt(
  lookup: alphaTab.rendering.BoundsLookup,
  score: alphaTab.model.Score,
  track: number,
  sel: NoteRef | null,
  px: number,
  py: number,
): Spot | null {
  const tr = score.tracks[track];
  if (!tr) return null;
  for (const sys of lookup.staffSystems) {
    for (const mb of sys.bars) {
      const mr = mb.realBounds;
      if (px < mr.x || px > mr.x + mr.w) continue;
      const seen = new Set<number>();
      for (const bb of mb.bars) {
        const staffIndex = bb.bar.staff.index;
        // Only the first bounds of a staff are its notation (with notation + tab, the tab follows).
        if (seen.has(staffIndex)) continue;
        seen.add(staffIndex);
        const staff = tr.staves[staffIndex];
        if (!staff || !staff.showStandardNotation) continue;
        const v = bb.visualBounds;
        const half = v.h / 8;
        const steps = Math.round((py - v.y) / half);
        if (steps < -LEDGER_STEPS || steps > 8 + LEDGER_STEPS) continue;
        const bar = staff.bars[mb.index];
        const pitch = bar && pitchAtStep(score, bar, steps);
        if (!bar || pitch === null) continue;
        const voiceIndex = sel && sel.staff === staffIndex && bar.voices[sel.voice] ? sel.voice : 0;
        const voice = bar.voices[voiceIndex];
        const y = v.y + steps * half;
        if (voiceIndex > 0 && voice.beats.every((b) => b.isEmpty)) {
          // Nothing in this voice yet: place by the first voice's beats (the one under or left of the pointer).
          const beats = bar.voices[0].beats.filter((b) => !b.isEmpty);
          let pick = beats[0];
          let gx = px;
          for (const b of beats) {
            const r = lookup.findBeat(b)?.visualBounds;
            if (r && r.x <= px + CHORD_SLACK) {
              pick = b;
              gx = r.x + r.w / 2;
            }
          }
          return { x: gx, y, half, pitch, staff: staffIndex, bar: mb.index, voice: voiceIndex, at: 0, insert: false, chord: false, time: pick?.playbackStart ?? 0 };
        }
        const { at, insert, chord, x } = placeInBar(lookup, voice, px);
        return { x: x ?? px, y, half, pitch, staff: staffIndex, bar: mb.index, voice: voiceIndex, at, insert, chord };
      }
    }
  }
  return null;
}

interface Place {
  at: number;
  insert: boolean;
  chord: boolean;
  /** The chord's note head column (the ghost note snaps to it). */
  x?: number;
}

/**
 * On a rest: fill it; on a beat's note heads: join that chord; else before the first beat whose middle is right of
 * the pointer (or at the end).
 */
function placeInBar(lookup: alphaTab.rendering.BoundsLookup, voice: alphaTab.model.Voice, px: number): Place {
  const beats = voice.beats;
  const free = (b: alphaTab.model.Beat) => b.isEmpty || b.notes.length === 0;
  // A bar with nothing but one rest (or an empty voice): anywhere in it fills that rest.
  if (beats.length === 1 && free(beats[0])) return { at: 0, insert: false, chord: false };
  for (const b of beats) {
    const bb = lookup.findBeat(b);
    const r = bb?.visualBounds;
    if (!r) continue;
    if (free(b) && px >= r.x - REST_SLACK && px <= r.x + r.w + REST_SLACK) return { at: b.index, insert: false, chord: false };
    const heads = (bb.notes ?? []).map((n) => n.noteHeadBounds);
    if (!free(b) && heads.length) {
      const left = Math.min(...heads.map((h) => h.x));
      const right = Math.max(...heads.map((h) => h.x + h.w));
      if (px >= left - CHORD_SLACK && px <= right + CHORD_SLACK) return { at: b.index, insert: false, chord: true, x: (left + right) / 2 };
    }
    if (px < r.x + r.w / 2) return { at: b.index, insert: true, chord: false };
  }
  return { at: beats.length, insert: true, chord: false };
}
