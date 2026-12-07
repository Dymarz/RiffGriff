// Three-way merge of library.json, for when another tab, window or computer wrote it meanwhile.
// Pure logic, unit-tested.
//
// base:   what this tab last read or wrote
// ours:   this tab's library now
// theirs: what is stored now (written by someone else since base)
//
// Per key: a side that left a value as in base takes the other side's change; if both changed it,
// objects are merged key by key, anything else goes to ours. Sessions are matched by (song, date),
// so practice logged in two tabs is all kept.
import type { Library, Session } from './library';

type Json = unknown;

function equal(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as Json[];
    return a.length === bb.length && a.every((x, i) => equal(x, bb[i]));
  }
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  return ka.length === kb.length && ka.every((k) => k in (b as object) && equal((a as Record<string, Json>)[k], (b as Record<string, Json>)[k]));
}

const isPlainObject = (v: Json): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);

const ABSENT = Symbol('absent');
type Maybe = Json | typeof ABSENT;

function merge3(base: Maybe, ours: Maybe, theirs: Maybe): Maybe {
  if (equal(ours, theirs)) return ours;
  if (equal(ours, base)) return theirs;
  if (equal(theirs, base)) return ours;
  if (isPlainObject(ours) && isPlainObject(theirs)) {
    return mergeObjects(isPlainObject(base) ? base : {}, ours, theirs);
  }
  // Both changed it differently, or one deleted what the other changed: keep the change.
  if (ours === ABSENT) return theirs;
  return ours;
}

function mergeObjects(base: Record<string, Json>, ours: Record<string, Json>, theirs: Record<string, Json>): Record<string, Json> {
  const out: Record<string, Json> = {};
  const keys = new Set([...Object.keys(theirs), ...Object.keys(ours)]);
  for (const k of keys) {
    const get = (o: Record<string, Json>): Maybe => (k in o ? o[k] : ABSENT);
    const v = merge3(get(base), get(ours), get(theirs));
    if (v !== ABSENT) out[k] = v;
  }
  return out;
}

const sessionKey = (s: Session) => `${s.song}\u0000${s.date}`;

function mergeSessions(base: Session[], ours: Session[], theirs: Session[]): Session[] {
  const b = new Map(base.map((s) => [sessionKey(s), s]));
  const o = new Map(ours.map((s) => [sessionKey(s), s]));
  const t = new Map(theirs.map((s) => [sessionKey(s), s]));
  const out: Session[] = [];
  for (const k of new Set([...t.keys(), ...o.keys()])) {
    const v = merge3(b.has(k) ? b.get(k) : ABSENT, o.has(k) ? o.get(k) : ABSENT, t.has(k) ? t.get(k) : ABSENT);
    if (v === ABSENT) continue;
    const s = v as Session;
    // The same visit saved in two places: keep the longer one.
    const a = o.get(k);
    const c = t.get(k);
    out.push(a && c && s.minutes < Math.max(a.minutes, c.minutes) ? (a.minutes >= c.minutes ? a : c) : s);
  }
  return out.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
}

export function mergeLibrary(base: Library, ours: Library, theirs: Library): Library {
  const { sessions: bs, ...bRest } = base;
  const { sessions: os, ...oRest } = ours;
  const { sessions: ts, ...tRest } = theirs;
  const rest = mergeObjects(bRest, oRest, tRest) as Omit<Library, 'sessions'>;
  return { ...rest, sessions: mergeSessions(bs, os, ts) } as Library;
}
