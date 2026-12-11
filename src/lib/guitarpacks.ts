// Better guitar sounds, loaded in the background: one small SoundFont per General MIDI guitar, cut from
// GeneralUser GS (scripts/soundfont/guitar_packs.py). The app starts with Sonivox as before; once a song
// is open, the packs of the guitars it plays are fetched one by one and appended to the synthesizer.
// alphaTab looks a preset up from the last loaded SoundFont backwards, so an appended pack wins over
// Sonivox for its program and everything else (bass, drums, clicks) stays Sonivox. Pure logic.

/** Bump when the packs change, so cached copies (service worker, browser) are replaced. */
export const GUITAR_PACK_VERSION = 1;

/** General MIDI guitars (0-based programs 24–31): nylon … harmonics. */
export const PACK_PROGRAMS: readonly number[] = [24, 25, 26, 27, 28, 29, 30, 31];

/** Path of a program's pack, relative to the app's base URL. */
export function packPath(program: number): string {
  return `guitars/gu-${program}.sf2?v=${GUITAR_PACK_VERSION}`;
}

/** Packs still missing for these programs, in the order they appear (the first guitar first), each once. */
export function packsNeeded(programs: Iterable<number>, have: ReadonlySet<number>): number[] {
  const out: number[] = [];
  for (const p of programs) if (PACK_PROGRAMS.includes(p) && !have.has(p) && !out.includes(p)) out.push(p);
  return out;
}
