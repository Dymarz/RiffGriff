import { MIN_SESSION_SECONDS, type Session } from './library';

/**
 * Measures how long playback actually runs during one visit of a song.
 * Pauses do not count. The visit start identifies the session, so repeated
 * flushes during one visit update the same session instead of adding new ones.
 */
export class PracticeTimer {
  readonly visitStart: string;
  private playingSince: number | null = null;
  private accumulatedMs = 0;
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
      this.accumulatedMs += this.now() - this.playingSince;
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
    const running = this.playingSince !== null ? this.now() - this.playingSince : 0;
    return Math.floor((this.accumulatedMs + running) / 1000);
  }

  /** The session to store, or null if the visit was too short to count. */
  session(): Session | null {
    const s = this.seconds;
    if (s < MIN_SESSION_SECONDS) return null;
    const session: Session = { song: this.song, date: this.visitStart, minutes: Math.round(s / 60), maxTempoPercent: this.maxTempo };
    if (this.cleanTempo) session.cleanTempoPercent = this.cleanTempo;
    return session;
  }
}

/** ISO-like local time without timezone suffix, e.g. 2026-12-04T19:30:00. */
export function localIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
