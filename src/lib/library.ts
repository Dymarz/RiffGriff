// Pure data model and logic for library.json. No DOM or file-system access here,
// so everything in this module is unit-testable.
import { normalizeSections, type Section } from './sections';
import type { TrainerSettings } from './trainer';
import type { GuitarSound, TrackMix } from './mix';
import type { MetronomeSettings } from './metronome';
import { normalizePlan, type Plan } from './plandata';
import { locale, t } from './i18n';

/**
 * Identifies an entry of the library: the file's '/'-separated path relative to the opened folder, or for a
 * photo folder its path with a trailing slash ("Noten/Lagrima/"). Used as key of `Library.songs` and as
 * `Session.song`, `PlanItem.song`. Variables holding one are usually called `path`.
 */
export type LibraryKey = string;

export const STATUSES = ['wishlist', 'learning', 'mastered', 'refresh'] as const;
export type Status = (typeof STATUSES)[number];

/** Status name in the current UI language. */
export function statusLabel(s: Status): string {
  return t().status[s];
}

/** Status values used by early development versions (German). */
const LEGACY_STATUS: Record<string, Status> = {
  merkliste: 'wishlist',
  inArbeit: 'learning',
  sitzt: 'mastered',
  auffrischen: 'refresh',
};

/** Soft limit for songs being learned: exceeding it shows a hint, nothing is blocked. */
export const LEARNING_LIMIT = 5;

/** Minimum playing time before a practice session is logged. */
export const MIN_SESSION_SECONDS = 60;

export const GP_EXTENSIONS = ['.gp3', '.gp4', '.gp5', '.gpx', '.gp'] as const;

export interface BarRange {
  fromBar: number; // 0-based, inclusive
  toBar: number;
}

export interface LastPractice {
  trackIndex: number;
  loop: BarRange | null;
  tempoPercent: number;
}

/** One entry per status change, written from the first change on. */
export interface StatusChange {
  date: string; // YYYY-MM-DD
  status: Status;
}

export interface SongEntry {
  title?: string;
  artist?: string;
  tags: string[];
  status: Status;
  source: string;
  notes: string;
  addedAt: string; // YYYY-MM-DD
  lastPractice?: LastPractice;
  lastPage?: number; // PDFs: page shown last (1-based), the "next spot" for Today
  pdfView?: PdfViewSettings; // PDFs: last used view
  trainer?: TrainerSettings; // last used tempo trainer settings
  mix?: TrackMix; // mute/solo per track index of the score
  guitarSound?: GuitarSound; // tabs: play guitar tracks as nylon/steel/clean/crunch/distorted; unset = as in the tab
  playCapo?: number; // tabs: sound as if the capo were on this fret (0 = no capo); unset = as written
  metronome?: MetronomeSettings; // sheet music: metronome tempo and beats per bar
  sections?: Section[];
  statusLog?: StatusChange[]; // oldest first
  original?: OriginalRef; // tabs: the photo or PDF the notation editor shows beside the score
  checkedBars?: number[]; // tabs: bars confirmed against the original in the editor (0-based, sorted)
  [unknown: string]: unknown; // fields written by newer versions are preserved
}

/** The original a tab is checked against in the editor: photos and PDFs of the library, shown one after the other. */
export interface OriginalRef {
  /** In reading order. A photo is one page, a PDF or a folder of photos as many as it has. */
  paths: LibraryKey[];
  /** Page shown last (1-based, counted across all of them). */
  page?: number;
  /** Zoom relative to the pane's width (1 = page as wide as the pane). */
  zoom?: number;
}

export interface Session {
  song: LibraryKey;
  date: string; // ISO start of the visit; (song, date) identifies a session
  minutes: number;
  maxTempoPercent: number; // 0 for PDFs (no playback, no tempo)
  cleanTempoPercent?: number; // highest tempo confirmed as clean ("✓ Clean") in this session
  [unknown: string]: unknown;
}

export interface Library {
  version: 1;
  songs: Record<LibraryKey, SongEntry>;
  sessions: Session[];
  plan?: Plan; // Today: daily goal, routines, weekly goals, days
  [unknown: string]: unknown;
}

export function isTabFile(name: string): boolean {
  const lower = name.toLowerCase();
  return GP_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Where the editor saves a tab file: a .gp file stays where it is; older formats (.gp3/.gp4/.gp5/.gpx) get a .gp
 * file next to them, since alphaTab only writes Guitar Pro 7. A name already taken gets " (2)", " (3)", ….
 */
export function editedPath(path: LibraryKey, existing: Set<LibraryKey>): LibraryKey {
  if (path.toLowerCase().endsWith('.gp')) return path;
  const base = path.replace(/\.[^./]+$/, '');
  for (let i = 1; ; i++) {
    const candidate = `${base}${i === 1 ? '' : ` (${i})`}.gp`;
    if (!existing.has(candidate)) return candidate;
  }
}

/** Sheet music as PDF: shown as pages, practiced with a manual timer instead of playback. */
export function isPdfFile(name: string): boolean {
  return name.toLowerCase().endsWith('.pdf');
}

/** Photos or scans of sheet music. HEIC (iPhone default) is left out: browsers can't decode it. */
export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png'] as const;
export function isImageFile(name: string): boolean {
  const lower = name.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}
/**
 * A folder of photos shown as one piece with several pages. Its library key is the folder path
 * with a trailing slash, e.g. "Noten/Danza Española/".
 */
export function isPhotoGroup(path: LibraryKey): boolean {
  return path.endsWith('/');
}
/** Sheet music without a player: PDFs, photos and photo folders. */
export function isSheetFile(name: string): boolean {
  return isPdfFile(name) || isImageFile(name) || isPhotoGroup(name);
}

export interface LibraryItems {
  /** Library keys: file paths, plus one folder key per photo folder. Sorted. */
  items: LibraryKey[];
  /** Photo folder key → paths of its photos in page order (by file name, numbers compared as numbers). */
  pages: Map<LibraryKey, string[]>;
}

/**
 * Turns scanned file paths into library items. A folder (not the root) that directly holds only
 * photos becomes one item whose pages are those photos. Photos next to tabs or PDFs stay single
 * items; tabs and PDFs are always single items.
 * `groups`: photo folder keys the library already has. Such a folder keeps its photos as one piece even
 * after other files (a PDF, a GP file) are added to it; those become entries of their own.
 */
export function libraryItems(paths: string[], groups: ReadonlySet<LibraryKey> = new Set()): LibraryItems {
  const byDir = new Map<string, string[]>();
  for (const p of paths) {
    const dir = p.slice(0, p.lastIndexOf('/') + 1);
    byDir.set(dir, [...(byDir.get(dir) ?? []), p]);
  }
  const items: LibraryKey[] = [];
  const pages = new Map<LibraryKey, string[]>();
  const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  for (const [dir, inDir] of byDir) {
    const photos = inDir.filter(isImageFile);
    if (dir && photos.length && (photos.length === inDir.length || groups.has(dir))) {
      items.push(dir, ...inDir.filter((p) => !isImageFile(p)));
      pages.set(dir, photos.sort(natural));
    } else {
      items.push(...inDir);
    }
  }
  items.sort((a, b) => a.localeCompare(b));
  return { items, pages };
}

/** Folder names in a library key's path, used as tags for new entries. A photo folder's own name is its title, not a tag. */
export function folderTags(path: LibraryKey): string[] {
  const parts = path.split('/').slice(0, -1);
  if (isPhotoGroup(path)) parts.pop();
  return parseTags(parts.join(','));
}
/** Files that become library entries. */
export function isLibraryFile(name: string): boolean {
  return isTabFile(name) || isSheetFile(name);
}

export type FileKind = 'tab' | 'sheet';
export function fileKindLabel(k: FileKind): string {
  return t().fileKind[k];
}

export function fileKind(path: LibraryKey): FileKind {
  return isSheetFile(path) ? 'sheet' : 'tab';
}

/** Short file type label shown next to a title, e.g. "GP5" or "PDF". */
export function fileTypeLabel(path: LibraryKey): string {
  if (isPhotoGroup(path)) return t().photosLabel;
  const ext = path.slice(path.lastIndexOf('.') + 1);
  return ext.toUpperCase();
}

/** How a PDF is shown: two pages side by side or one long column; zoom to fit or in percent. */
/** How a sheet (PDF or photo) is shown; stored per song as `pdfView`. */
export interface PdfViewSettings {
  mode: 'stand' | 'scroll';
  zoom: 'page' | 'width' | number; // number = scale, 1 = 100 %
  /** Photos only: greyscale and more contrast, so the paper turns white. */
  clean?: boolean;
}

/** Today's date as 'YYYY-MM-DD' in local time: the key of a day in library.json. */
export function todayKey(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function emptyLibrary(): Library {
  return { version: 1, songs: {}, sessions: [] };
}

export function newSong(now = new Date()): SongEntry {
  return { tags: [], status: 'wishlist', source: '', notes: '', addedAt: todayKey(now) };
}

/**
 * The data format this app writes. Bump it when a change would be misread by older versions (a new
 * status, goal kind, …): older versions then refuse to open the file instead of saving it back damaged.
 */
export const LIBRARY_VERSION = 1;

/** library.json was written by a newer version of the app; it must not be saved by this one. */
export class NewerLibraryError extends Error {
  constructor(readonly version: number) {
    super(`library.json has format version ${version}, this app knows ${LIBRARY_VERSION}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Parses library.json text leniently: missing or broken fields get defaults, unknown fields stay.
 * Throws if the text isn't a library at all, and NewerLibraryError for a newer format.
 * `requireSongs`: also throw if there is no `songs` object (for loading a file the user picked, so a
 * random JSON file doesn't become an empty library).
 */
export function parseLibrary(text: string | null, { requireSongs = false } = {}): Library {
  if (!text || !text.trim()) {
    if (requireSongs) throw new Error('the file is empty');
    return emptyLibrary();
  }
  const raw = JSON.parse(text) as Record<string, unknown>;
  if (!isObject(raw)) throw new Error('library.json does not contain a JSON object');
  if (typeof raw.version === 'number' && raw.version > LIBRARY_VERSION) throw new NewerLibraryError(raw.version);
  if (raw.songs !== undefined ? !isObject(raw.songs) : requireSongs) {
    throw new Error('no "songs" object');
  }
  if (raw.sessions !== undefined && !Array.isArray(raw.sessions)) throw new Error('"sessions" is not a list');
  const songs: Record<LibraryKey, SongEntry> = {};
  const rawSongs = (raw.songs ?? {}) as Record<string, Record<string, unknown>>;
  for (const [path, s] of Object.entries(rawSongs)) {
    if (typeof s !== 'object' || s === null) continue;
    songs[path] = {
      ...s,
      tags: Array.isArray(s.tags) ? s.tags.filter((t): t is string => typeof t === 'string') : [],
      status: STATUSES.includes(s.status as Status)
        ? (s.status as Status)
        : (LEGACY_STATUS[s.status as string] ?? 'wishlist'),
      source: typeof s.source === 'string' ? s.source : '',
      notes: typeof s.notes === 'string' ? s.notes : '',
      addedAt: typeof s.addedAt === 'string' ? s.addedAt : todayKey(),
    };
    if (s.sections !== undefined) songs[path].sections = normalizeSections(s.sections);
    if (s.statusLog !== undefined) songs[path].statusLog = normalizeStatusLog(s.statusLog);
  }
  const sessions = Array.isArray(raw.sessions)
    ? (raw.sessions as Session[]).filter(
        (x) => x && typeof x.song === 'string' && typeof x.date === 'string' && typeof x.minutes === 'number',
      )
    : [];
  const lib: Library = { ...raw, version: 1, songs, sessions };
  if (raw.plan !== undefined) lib.plan = normalizePlan(raw.plan);
  return lib;
}

export function serializeLibrary(lib: Library): string {
  return JSON.stringify(lib, null, 2) + '\n';
}

export interface SyncResult {
  library: Library;
  added: LibraryKey[];
  orphans: LibraryKey[]; // entries in library.json without a matching file
}

/** Adds entries for new files. Entries without a file are kept (and reported as orphans). */
export function syncWithFiles(lib: Library, keys: LibraryKey[], now = new Date()): SyncResult {
  const songs = { ...lib.songs };
  const added: LibraryKey[] = [];
  for (const k of keys) {
    if (!songs[k]) {
      songs[k] = { ...newSong(now), tags: folderTags(k) };
      added.push(k);
    }
  }
  const fileSet = new Set(keys);
  const orphans = Object.keys(songs).filter((p) => !fileSet.has(p)).sort();
  return { library: { ...lib, songs }, added, orphans };
}

/** Changes fields of an entry. Unknown path, or every value already the same: returns `lib` itself (nothing to write). */
export function updateSong(lib: Library, path: LibraryKey, patch: Partial<SongEntry>): Library {
  const current = lib.songs[path];
  if (!current) return lib;
  if (Object.entries(patch).every(([k, v]) => current[k] === v)) return lib;
  return { ...lib, songs: { ...lib.songs, [path]: { ...current, ...patch } } };
}

function normalizeStatusLog(raw: unknown): StatusChange[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c) => (c && typeof c.status === 'string' && LEGACY_STATUS[c.status] ? { ...c, status: LEGACY_STATUS[c.status] } : c))
    .filter(
      (c): c is StatusChange =>
        !!c && typeof c.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.date) && STATUSES.includes(c.status),
    )
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Sets a song's status and records the change in its statusLog. The first recorded
 * change also notes the previous status (from addedAt), so the log describes every
 * phase. Several changes on one day keep only the last.
 */
export function changeStatus(lib: Library, path: LibraryKey, status: Status, now = new Date()): Library {
  const song = lib.songs[path];
  if (!song || song.status === status) return lib;
  const day = todayKey(now);
  const fresh = !song.statusLog?.length;
  const log = fresh ? [{ date: song.addedAt < day ? song.addedAt : day, status: song.status }] : [...song.statusLog!];
  // Several changes on one day keep only the last; the first entry (the status before) always stays.
  if (log.length > 1 && log[log.length - 1].date === day) log.pop();
  if (log[log.length - 1]?.status !== status) log.push({ date: day, status });
  return updateSong(lib, path, { status, statusLog: log });
}

export function removeSong(lib: Library, path: LibraryKey): Library {
  return removeSongs(lib, [path]);
}

/**
 * Removes several entries in one go (e.g. orphans of moved files). Their sessions stay: they are
 * history, so calendar, streak and weekly goals don't shrink afterwards.
 */
export function removeSongs(lib: Library, paths: LibraryKey[]): Library {
  const gone = new Set(paths);
  const songs = { ...lib.songs };
  for (const p of gone) delete songs[p];
  return { ...lib, songs };
}

/**
 * Most entries have no file: probably the wrong folder (e.g. in Firefox, another folder with the same
 * name shares its data) rather than files that were moved. Then don't make deleting them easy.
 */
export function mostlyOrphaned(orphanCount: number, total: number): boolean {
  return total >= 4 && orphanCount * 2 > total;
}

export function countLearning(lib: Library): number {
  return Object.values(lib.songs).filter((s) => s.status === 'learning').length;
}

/** True if switching `path` to "learning" would exceed the soft limit. */
export function wouldExceedLearning(lib: Library, path: LibraryKey): boolean {
  if (lib.songs[path]?.status === 'learning') return false;
  return countLearning(lib) >= LEARNING_LIMIT;
}

/** Inserts or updates the session identified by (song, date). */
export function upsertSession(lib: Library, session: Session): Library {
  const idx = lib.sessions.findIndex((s) => s.song === session.song && s.date === session.date);
  if (idx >= 0) {
    const cur = lib.sessions[idx] as unknown as Record<string, unknown>;
    if (Object.entries(session).every(([k, v]) => cur[k] === v)) return lib; // nothing new: no write
  }
  const sessions = [...lib.sessions];
  if (idx >= 0) sessions[idx] = { ...sessions[idx], ...session };
  else sessions.push(session);
  return { ...lib, sessions };
}

export interface SongStats {
  lastPracticed: string | null; // ISO date-time
  totalMinutes: number;
  sessionCount: number;
}

export function songStats(lib: Library): Map<LibraryKey, SongStats> {
  const map = new Map<LibraryKey, SongStats>();
  for (const s of lib.sessions) {
    const st = map.get(s.song) ?? { lastPracticed: null, totalMinutes: 0, sessionCount: 0 };
    st.totalMinutes += s.minutes;
    st.sessionCount += 1;
    if (!st.lastPracticed || s.date > st.lastPracticed) st.lastPracticed = s.date;
    map.set(s.song, st);
  }
  return map;
}

/** Songs to suggest for practice: "learning" and "refresh", longest not practiced first. */
export function practiceCandidates(lib: Library, existing?: Set<LibraryKey>): LibraryKey[] {
  const stats = songStats(lib);
  return Object.entries(lib.songs)
    .filter(([p, s]) => (s.status === 'learning' || s.status === 'refresh') && (!existing || existing.has(p)))
    .map(([p]) => p)
    .sort((a, b) => {
      const la = stats.get(a)?.lastPracticed ?? '';
      const lb = stats.get(b)?.lastPracticed ?? '';
      if (la !== lb) return la < lb ? -1 : 1; // never practiced ('') comes first
      return displayTitle(a, lib.songs[a]).localeCompare(displayTitle(b, lib.songs[b]));
    });
}

export function displayTitle(path: LibraryKey, song?: SongEntry): string {
  if (song?.title) return song.title;
  if (isPhotoGroup(path)) return path.slice(0, -1).split('/').pop() ?? path;
  const name = path.split('/').pop() ?? path;
  return name.replace(/\.[^.]+$/, '');
}

/** All tags, sorted. With `existing`, only tags of entries whose file is still there (orphans' tags left out). */
export function allTags(lib: Library, existing?: Set<LibraryKey>): string[] {
  const set = new Set<string>();
  for (const [p, s] of Object.entries(lib.songs)) if (!existing || existing.has(p)) s.tags.forEach((t) => set.add(t));
  return [...set].sort((a, b) => a.localeCompare(b));
}

export interface TagUse {
  tag: string;
  /** Entries whose file exists. 0 means the tag is unused (only orphans carry it). */
  songs: number;
  orphans: number;
}

/** How often each tag is used, split into entries with and without a file. Sorted by tag. */
export function tagUsage(lib: Library, existing: Set<LibraryKey>): TagUse[] {
  const map = new Map<string, TagUse>();
  for (const [p, s] of Object.entries(lib.songs)) {
    for (const tag of s.tags) {
      const u = map.get(tag) ?? { tag, songs: 0, orphans: 0 };
      if (existing.has(p)) u.songs++;
      else u.orphans++;
      map.set(tag, u);
    }
  }
  return [...map.values()].sort((a, b) => a.tag.localeCompare(b.tag));
}

/** Tag uses with the most songs first; equal counts stay sorted by tag. */
export function byFrequency(usage: TagUse[]): TagUse[] {
  return [...usage].sort((a, b) => b.songs - a.songs || a.tag.localeCompare(b.tag));
}

/** Removes the given tags from every entry. Entries without those tags stay the same object. */
export function removeTags(lib: Library, tags: string[]): Library {
  const gone = new Set(tags);
  const songs: Library['songs'] = {};
  for (const [p, s] of Object.entries(lib.songs)) {
    songs[p] = s.tags.some((t) => gone.has(t)) ? { ...s, tags: s.tags.filter((t) => !gone.has(t)) } : s;
  }
  return { ...lib, songs };
}

export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(',')) {
    const t = raw.trim();
    if (t && !seen.has(t.toLowerCase())) {
      seen.add(t.toLowerCase());
      out.push(t);
    }
  }
  return out;
}

export interface Filter {
  query: string;
  status: Status | '';
  /** Tags to show: songs need all of them (`tagMode` "all") or at least one ("any"). */
  tags: string[];
  tagMode: 'all' | 'any';
  /** Tags to leave out: songs with any of them are hidden. */
  exclude: string[];
  kind: FileKind | '';
}

export const EMPTY_FILTER: Filter = { query: '', status: '', tags: [], tagMode: 'all', exclude: [], kind: '' };

export function matchesFilter(path: LibraryKey, song: SongEntry, f: Filter): boolean {
  if (f.status && song.status !== f.status) return false;
  if (f.tags.length) {
    const has = (t: string) => song.tags.includes(t);
    if (f.tagMode === 'any' ? !f.tags.some(has) : !f.tags.every(has)) return false;
  }
  if (f.exclude.length && song.tags.some((t) => f.exclude.includes(t))) return false;
  if (f.kind && fileKind(path) !== f.kind) return false;
  const q = f.query.trim().toLowerCase();
  if (!q) return true;
  const hay = [displayTitle(path, song), song.artist ?? '', path, ...song.tags].join(' ').toLowerCase();
  return q.split(/\s+/).every((word) => hay.includes(word));
}

export function formatLoop(lp?: LastPractice): string {
  if (!lp) return '';
  const m = t().loop;
  const loop = lp.loop
    ? lp.loop.fromBar === lp.loop.toBar
      ? m.bar(lp.loop.fromBar + 1)
      : m.bars(lp.loop.fromBar + 1, lp.loop.toBar + 1)
    : m.wholeSong;
  return `${loop} · ${lp.tempoPercent}%`;
}

export function formatRelativeDay(iso: string | null, now = new Date()): string {
  const m = t().time;
  if (!iso) return m.never;
  const d = new Date(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (days <= 0) return m.today;
  if (days === 1) return m.yesterday;
  if (days < 14) return m.daysAgo(days);
  return formatDate(d);
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
}
