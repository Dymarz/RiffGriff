// The one observation of the day above the plan: something true and interesting about the last weeks, or nothing.
// It is chosen once a day and kept (`plan.observed`), nothing repeats within two weeks. Only what the user did or
// confirmed counts, and it never blames for not practicing. Pure, unit-tested.
import { addDays, dayKey, daysBetween } from './history';
import { displayTitle, type Library, type LibraryKey } from './library';
import { lastPlayed, playedDays } from './opened';
import type { Observation, Plan } from './plandata';
import { t } from './i18n';

const RECENT_DAYS = 14; // progress must be this fresh; also how long nothing repeats
const COMPARE_DAYS = 90;
const MIN_GAIN = 5; // tempo percent
const MASTERED_DAYS = 7;
const FORGOTTEN_DAYS = 21;
const MIX_DAYS = 30;
const MIX_PAUSE = 7; // the mix changes slowly: at most once a week
const MIX_MIN = 10; // days × songs, or the shares mean little
const MIX_SHARE = 40; // percent the most played tag needs
const MIX_TAG_SONGS = 3; // a tag needs this many songs to be called rare

/** Songs that sit now, after having been worked on. */
function mastered(lib: Library, today: string): Observation[] {
  return Object.entries(lib.songs).flatMap(([song, s]): Observation[] => {
    const log = s.statusLog ?? [];
    const last = log[log.length - 1];
    const before = log[log.length - 2];
    if (s.status !== 'mastered' || last?.status !== 'mastered' || before?.status !== 'learning') return [];
    const days = daysBetween(before.date, last.date);
    return daysBetween(last.date, today) < MASTERED_DAYS && days >= 7 ? [{ kind: 'mastered', song, days }] : [];
  });
}

/** A higher tempo confirmed as clean than ever in the months before, the largest gain first. */
function progress(lib: Library, today: string): Observation[] {
  const recent = addDays(today, -RECENT_DAYS);
  const oldest = addDays(today, -COMPARE_DAYS);
  const best = new Map<LibraryKey, { now: number; then: number; since: string }>();
  for (const s of lib.sessions) {
    const day = dayKey(s.date);
    const tempo = s.cleanTempoPercent ?? 0;
    if (!tempo || day < oldest || day > today || !lib.songs[s.song]) continue;
    const b = best.get(s.song) ?? { now: 0, then: 0, since: '' };
    if (day > recent) b.now = Math.max(b.now, tempo);
    else if (tempo >= b.then) Object.assign(b, { then: tempo, since: day > b.since ? day : b.since });
    best.set(s.song, b);
  }
  return [...best]
    .filter(([, b]) => b.then > 0 && b.now - b.then >= MIN_GAIN)
    .sort(([, a], [, b]) => b.now - b.then - (a.now - a.then))
    .map(([song, b]) => ({ kind: 'progress', song, from: b.then, to: b.now, days: daysBetween(b.since, today) }));
}

/** Songs that sat once and lie idle. Only claimed once the app has noted opened songs for that long. */
function forgotten(lib: Library, today: string): Observation[] {
  if (!lib.openedSince || daysBetween(lib.openedSince, today) < FORGOTTEN_DAYS) return [];
  const last = lastPlayed(lib);
  return Object.entries(lib.songs).flatMap(([song, s]): Observation[] => {
    const day = last.get(song);
    if (!day || (s.status !== 'mastered' && s.status !== 'refresh')) return [];
    const days = daysBetween(day, today);
    return days >= FORGOTTEN_DAYS ? [{ kind: 'forgotten', song, days }] : [];
  });
}

/** The tag played most in the last weeks, against one that hardly was (and never shares a song with it). */
function mix(lib: Library, today: string): Observation[] {
  if (!lib.openedSince || daysBetween(lib.openedSince, today) < RECENT_DAYS) return [];
  const from = addDays(today, -MIX_DAYS);
  const count = new Map<string, number>();
  const songs = new Map<string, number>();
  const played = playedDays(lib);
  let all = 0;
  for (const [path, s] of Object.entries(lib.songs)) {
    const n = [...(played.get(path) ?? [])].filter((d) => d > from && d <= today).length;
    all += n;
    for (const tag of new Set(s.tags)) {
      count.set(tag, (count.get(tag) ?? 0) + n);
      songs.set(tag, (songs.get(tag) ?? 0) + 1);
    }
  }
  if (all < MIX_MIN) return [];
  const share = (n: number) => Math.round((n / all) * 100);
  // A tag on every song (a top folder) has nothing to compare with, so the next one gets its turn.
  for (const [top, most] of [...count].filter(([, n]) => share(n) >= MIX_SHARE).sort((a, b) => b[1] - a[1])) {
    const together = new Set(Object.values(lib.songs).flatMap((s) => (s.tags.includes(top) ? s.tags : [])));
    const rare = [...count].filter(([tag]) => !together.has(tag) && songs.get(tag)! >= MIX_TAG_SONGS).sort((a, b) => a[1] - b[1])[0];
    if (rare && rare[1] * 2 <= most) return [{ kind: 'mix', tag: top, share: share(most), other: rare[0], otherShare: share(rare[1]) }];
  }
  return [];
}

const key = (o: Observation) => (o.kind === 'mix' ? 'mix' : `${o.kind} ${o.song}`);

/**
 * What is new today: fresh progress first, then a forgotten song, then the mix. Null on days with nothing to say.
 * Songs whose file is missing (not in `existing`) are left out.
 */
export function pickObservation(all: Library, observed: Record<string, Observation>, today: string, existing?: Set<LibraryKey>): Observation | null {
  const lib = existing ? { ...all, songs: Object.fromEntries(Object.entries(all.songs).filter(([p]) => existing.has(p))) } : all;
  const shown = Object.entries(observed).filter(([d]) => daysBetween(d, today) <= RECENT_DAYS);
  const seen = new Set(shown.filter(([, o]) => o.kind !== 'mix').map(([, o]) => key(o)));
  const fresh = (list: Observation[]) => list.filter((o) => !seen.has(key(o)));
  const first = fresh([...mastered(lib, today), ...progress(lib, today)])[0];
  if (first) return first;
  const idle = fresh(forgotten(lib, today));
  if (idle.length) return idle[Math.floor(Math.random() * idle.length)];
  const mixed = shown.some(([d, o]) => o.kind === 'mix' && daysBetween(d, today) < MIX_PAUSE);
  return mixed ? null : (mix(lib, today)[0] ?? null);
}

/** Keeps the day's observation and forgets the ones too old to matter. */
export function keepObservation(plan: Plan, today: string, o: Observation): Plan {
  const oldest = addDays(today, -RECENT_DAYS);
  const kept = Object.entries(plan.observed ?? {}).filter(([d]) => d >= oldest);
  return { ...plan, observed: { ...Object.fromEntries(kept), [today]: o } };
}

/** The day's observation while it still holds: a forgotten song played today is no longer forgotten. */
export function observationOf(lib: Library, plan: Plan, today: string): Observation | null {
  const o = plan.observed?.[today];
  if (!o) return null;
  if (o.kind === 'mix') return o;
  if (!lib.songs[o.song]) return null;
  return o.kind === 'forgotten' && lastPlayed(lib).get(o.song) === today ? null : o;
}

/** Its subject and the sentence about it. */
export function observationText(lib: Library, o: Observation): { subject: string; text: string } {
  const L = t().observation;
  if (o.kind === 'mix') return { subject: L.lately, text: L.mix(o.tag, o.share, o.other, o.otherShare) };
  const subject = displayTitle(o.song, lib.songs[o.song]);
  if (o.kind === 'progress') return { subject, text: L.progress(o.from, o.to, o.days) };
  return { subject, text: o.kind === 'mastered' ? L.mastered(o.days) : L.forgotten(o.days) };
}
