import { MIN_SESSION_SECONDS, type Session } from './library';

/**
 * Measures how long playback actually runs during one visit of a song.
 * Pauses do not count. The visit start identifies the session, so repeated
 * flushes during one visit update the same session instead of adding new ones.
 */
export class PracticeTimer {
  readonly visitStart: string;
  private playingSince: number | null = null;
  /** Played milliseconds per local day ('YYYY-MM-DD'), in the order the days came. */
  private msByDay = new Map<string, number>();
  private maxTempo = 0;
  private cleanTempo = 0;

  constructor(
    readonly song: string,
    private readonly now: () => number = Date.now,
  ) {
    this.visitStart = localIso(new Date(this.now()));
  }

  setPlaying(playing: boolean, tempoPercent: number) {
    if (playing && this.playingSince === null) {
      this.playingSince = this.now();
      this.noteTempo(tempoPercent);
    } else if (!playing && this.playingSince !== null) {
      this.addPlayed(this.playingSince, this.now());
      this.playingSince = null;
    }
  }

  /** Call when the tempo changes; only tempi used while playing count. */
  noteTempo(tempoPercent: number) {
    if (this.playingSince !== null) this.maxTempo = Math.max(this.maxTempo, tempoPercent);
  }

  /** You confirmed a clean repetition at this tempo. */
  noteClean(tempoPercent: number) {
    this.cleanTempo = Math.max(this.cleanTempo, tempoPercent);
  }

  get seconds(): number {
    return Math.floor(this.totalMs() / 1000);
  }

  /**
   * The sessions to store: one per day the played time falls on (a visit over midnight gives two, so
   * each day and week gets its own minutes). Empty if the visit was too short to count. The first
   * starts at the visit start, later ones at midnight; the same visit always yields the same dates.
   */
  sessions(): Session[] {
    if (this.seconds < MIN_SESSION_SECONDS) return [];
    const days = this.byDay();
    const out: Session[] = [];
    let first = true;
    for (const [day, ms] of days) {
      const minutes = Math.round(ms / 60000);
      const isFirst = first;
      first = false;
      if (minutes === 0 && !(isFirst && days.size === 1)) continue; // a few seconds on one side of midnight
      out.push({
        song: this.song,
        date: isFirst ? this.visitStart : `${day}T00:00:00`,
        minutes,
        maxTempoPercent: this.maxTempo,
      });
    }
    if (this.cleanTempo && out.length) out[out.length - 1].cleanTempoPercent = this.cleanTempo;
    return out;
  }

  private totalMs(): number {
    let ms = 0;
    for (const v of this.byDay().values()) ms += v;
    return ms;
  }

  /** Played time per day, including a run that is still going. */
  private byDay(): Map<string, number> {
    if (this.playingSince === null) return this.msByDay;
    const copy = new Map(this.msByDay);
    splitAtMidnight(this.playingSince, this.now(), copy);
    return copy;
  }

  private addPlayed(from: number, to: number) {
    splitAtMidnight(from, to, this.msByDay);
  }
}

/** Adds the time from `from` to `to` (ms) to `byDay`, split at local midnights. */
function splitAtMidnight(from: number, to: number, byDay: Map<string, number>) {
  let t = from;
  while (t < to) {
    const d = new Date(t);
    const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const end = Math.min(to, next);
    const day = localIso(d).slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + (end - t));
    t = end;
  }
}

/** ISO-like local time without timezone suffix, e.g. 2026-12-04T19:30:00. */
export function localIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
