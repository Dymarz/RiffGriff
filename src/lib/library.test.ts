import { practiceCandidates } from './opened';
import { describe, expect, it } from 'vitest';
import { statusChanges } from './history';
import {
  editedPath,
  NewerLibraryError,
  changeStatus,
  emptyLibrary,
  allTags,
  removeSongs,
  removeTags,
  tagUsage,
  byFrequency,
  fileKind,
  displayTitle,
  folderTags,
  libraryItems,
  fileTypeLabel,
  isLibraryFile,
  isSheetFile,
  formatLoop,
  isTabFile,
  matchesFilter,
  EMPTY_FILTER,
  newSong,
  parseLibrary,
  parseTags,
  removeSong,
  mostlyOrphaned,
  serializeLibrary,
  songStats,
  syncWithFiles,
  updateSong,
  upsertSession,
  wouldExceedLearning,
  type Library,
} from './library';

const NOW = new Date('2026-12-04T12:00:00');

function lib(songs: Record<string, Partial<ReturnType<typeof newSong>>>, sessions: Library['sessions'] = []): Library {
  const out = emptyLibrary();
  for (const [p, s] of Object.entries(songs)) out.songs[p] = { ...newSong(NOW), ...s };
  out.sessions = sessions;
  return out;
}

describe('editedPath', () => {
  it('keeps a .gp file and puts a .gp next to older formats', () => {
    expect(editedPath('Metal/Song.gp', new Set())).toBe('Metal/Song.gp');
    expect(editedPath('Metal/Song.GP', new Set())).toBe('Metal/Song.GP');
    expect(editedPath('Metal/Song.gp5', new Set(['Metal/Song.gp5']))).toBe('Metal/Song.gp');
    expect(editedPath('a.b/Song.gpx', new Set())).toBe('a.b/Song.gp');
  });

  it('does not take a name that is already there', () => {
    expect(editedPath('Song.gp4', new Set(['Song.gp', 'Song (2).gp']))).toBe('Song (3).gp');
  });
});

describe('isTabFile', () => {
  it('accepts Guitar Pro extensions case-insensitively', () => {
    expect(isTabFile('a.gp4')).toBe(true);
    expect(isTabFile('B.GP5')).toBe(true);
    expect(isTabFile('c.gp')).toBe(true);
    expect(isTabFile('d.gpx')).toBe(true);
    expect(isTabFile('e.pdf')).toBe(false);
    expect(isTabFile('library.json')).toBe(false);
  });
});

describe('parseLibrary', () => {
  it('refuses a newer format instead of downgrading it (D6)', () => {
    expect(() => parseLibrary(JSON.stringify({ version: 2, songs: {}, sessions: [] }))).toThrow(NewerLibraryError);
    expect(parseLibrary(JSON.stringify({ version: 1, songs: {} })).version).toBe(1);
  });

  it('refuses JSON that is not a library (D7)', () => {
    expect(() => parseLibrary(JSON.stringify({ songs: ['a', 'b'] }))).toThrow(/songs/);
    expect(() => parseLibrary(JSON.stringify({ songs: {}, sessions: {} }))).toThrow(/sessions/);
    // package.json and the like: fine as an (empty) library.json in the folder, but not as a file to load
    expect(() => parseLibrary(JSON.stringify({ name: 'x', dependencies: {} }), { requireSongs: true })).toThrow(/songs/);
    expect(() => parseLibrary('', { requireSongs: true })).toThrow();
    expect(parseLibrary(JSON.stringify({ songs: {} }), { requireSongs: true }).songs).toEqual({});
  });

  it('maps old German statuses in the status log too (D13)', () => {
    const lib = parseLibrary(
      JSON.stringify({
        songs: { 'a.gp': { status: 'sitzt', statusLog: [{ date: '2026-11-01', status: 'merkliste' }, { date: '2026-11-05', status: 'inArbeit' }] } },
      }),
    );
    expect(lib.songs['a.gp'].statusLog).toEqual([
      { date: '2026-11-01', status: 'wishlist' },
      { date: '2026-11-05', status: 'learning' },
    ]);
  });

  it('returns an empty library for missing content', () => {
    expect(parseLibrary(null)).toEqual(emptyLibrary());
    expect(parseLibrary('  ')).toEqual(emptyLibrary());
  });

  it('fills defaults and preserves unknown fields', () => {
    const parsed = parseLibrary(
      JSON.stringify({
        future: { x: 1 },
        songs: { 'a.gp4': { status: 'bogus', tags: ['Metal', 3], extra: 'keep' } },
        sessions: [{ song: 'a.gp4', date: '2026-12-01T10:00:00', minutes: 5, maxTempoPercent: 80 }, { nope: 1 }],
      }),
    );
    expect(parsed.future).toEqual({ x: 1 });
    expect(parsed.songs['a.gp4'].status).toBe('wishlist');
    expect(parsed.songs['a.gp4'].tags).toEqual(['Metal']);
    expect(parsed.songs['a.gp4'].extra).toBe('keep');
    expect(parsed.sessions).toHaveLength(1);
  });

  it('maps legacy German status values', () => {
    const parsed = parseLibrary(
      JSON.stringify({ songs: { a: { status: 'inArbeit' }, b: { status: 'sitzt' }, c: { status: 'auffrischen' }, d: { status: 'merkliste' } } }),
    );
    expect(Object.values(parsed.songs).map((s) => s.status)).toEqual(['learning', 'mastered', 'refresh', 'wishlist']);
  });

  it('round-trips through serializeLibrary', () => {
    const l = lib({ 'x/y.gp5': { status: 'mastered', tags: ['Klassik'] } });
    expect(parseLibrary(serializeLibrary(l))).toEqual(l);
  });

  it('rejects non-object JSON', () => {
    expect(() => parseLibrary('[]')).toThrow();
  });
});

describe('syncWithFiles', () => {
  it('adds new files and reports orphans without deleting them', () => {
    const l = lib({ 'old.gp4': { status: 'mastered' }, 'keep.gp4': {} });
    const r = syncWithFiles(l, ['keep.gp4', 'new.gp5'], NOW);
    expect(r.added).toEqual(['new.gp5']);
    expect(r.orphans).toEqual(['old.gp4']);
    expect(r.library.songs['new.gp5'].addedAt).toBe('2026-12-04');
    expect(r.library.songs['old.gp4'].status).toBe('mastered');
  });
});

describe('learning limit', () => {
  const five = lib(Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`${i}.gp4`, { status: 'learning' as const }])));

  it('warns when a sixth song would be set to learning', () => {
    expect(wouldExceedLearning({ ...five, songs: { ...five.songs, '6.gp4': newSong() } }, '6.gp4')).toBe(true);
  });

  it('does not warn for a song that is already learning', () => {
    expect(wouldExceedLearning(five, '1.gp4')).toBe(false);
  });
});

describe('sessions', () => {
  it('upserts by song and start date', () => {
    let l = lib({ 'a.gp4': {} });
    l = upsertSession(l, { song: 'a.gp4', date: 'T1', minutes: 2, maxTempoPercent: 70 });
    l = upsertSession(l, { song: 'a.gp4', date: 'T1', minutes: 5, maxTempoPercent: 80 });
    l = upsertSession(l, { song: 'a.gp4', date: 'T2', minutes: 1, maxTempoPercent: 60 });
    expect(l.sessions).toEqual([
      { song: 'a.gp4', date: 'T1', minutes: 5, maxTempoPercent: 80 },
      { song: 'a.gp4', date: 'T2', minutes: 1, maxTempoPercent: 60 },
    ]);
    const st = songStats(l).get('a.gp4')!;
    expect(st.totalMinutes).toBe(6);
    expect(st.lastPracticed).toBe('T2');
  });

  it('upsertSession returns the same library when nothing changed (no needless write)', () => {
    const s = { song: 'a.gp4', date: 'T1', minutes: 5, maxTempoPercent: 80 };
    const l = upsertSession(lib({ 'a.gp4': {} }), s);
    expect(upsertSession(l, { ...s })).toBe(l);
    expect(upsertSession(l, { ...s, minutes: 6 })).not.toBe(l);
  });

  it('removeSong keeps its sessions as history (D8)', () => {
    const l = lib({ 'a.gp4': {} }, [{ song: 'a.gp4', date: 'T', minutes: 3, maxTempoPercent: 100 }]);
    const r = removeSong(l, 'a.gp4');
    expect(r.songs).toEqual({});
    expect(r.sessions).toEqual(l.sessions);
  });
});

describe('mostlyOrphaned', () => {
  it('is true when more than half of at least 4 entries have no file (D5)', () => {
    expect(mostlyOrphaned(3, 4)).toBe(true);
    expect(mostlyOrphaned(2, 4)).toBe(false);
    expect(mostlyOrphaned(3, 3)).toBe(false); // too few to tell
    expect(mostlyOrphaned(0, 0)).toBe(false);
  });
});

describe('practiceCandidates', () => {
  it('lists learning and refresh, never practiced first, then oldest first', () => {
    const l = lib(
      {
        'recent.gp4': { status: 'learning' },
        'old.gp4': { status: 'refresh' },
        'never.gp4': { status: 'learning' },
        'done.gp4': { status: 'mastered' },
        'wish.gp4': { status: 'wishlist' },
      },
      [
        { song: 'recent.gp4', date: '2026-12-03T10:00:00', minutes: 5, maxTempoPercent: 80 },
        { song: 'old.gp4', date: '2026-11-01T10:00:00', minutes: 5, maxTempoPercent: 80 },
      ],
    );
    expect(practiceCandidates(l)).toEqual(['never.gp4', 'old.gp4', 'recent.gp4']);
    expect(practiceCandidates(l, new Set(['old.gp4', 'recent.gp4']))).toEqual(['old.gp4', 'recent.gp4']);
  });
});

describe('helpers', () => {
  it('parseTags trims and de-duplicates case-insensitively', () => {
    expect(parseTags(' Metal, metal ,Klassik,, ')).toEqual(['Metal', 'Klassik']);
  });

  it('matchesFilter combines query, status and tag', () => {
    const s = { ...newSong(), title: 'Master of Puppets', artist: 'Metallica', tags: ['Metal'], status: 'learning' as const };
    expect(matchesFilter('m.gp5', s, { ...EMPTY_FILTER, query: 'puppets metallica' })).toBe(true);
    expect(matchesFilter('m.gp5', s, { ...EMPTY_FILTER, status: 'mastered' })).toBe(false);
    expect(matchesFilter('m.gp5', s, { ...EMPTY_FILTER, tags: ['Klassik'] })).toBe(false);
  });

  it('formatLoop shows 1-based bars', () => {
    expect(formatLoop({ trackIndex: 0, loop: { fromBar: 16, toBar: 23 }, tempoPercent: 80 })).toBe('Bars 17–24 · 80%');
    expect(formatLoop({ trackIndex: 0, loop: null, tempoPercent: 100 })).toBe('Whole song · 100%');
  });

  it('updateSong returns the same library when nothing changes', () => {
    const l = syncWithFiles(emptyLibrary(), ['a.gp']).library;
    expect(updateSong(l, 'a.gp', { notes: '' })).toBe(l);
    expect(updateSong(l, 'a.gp', { notes: 'x' }).songs['a.gp'].notes).toBe('x');
  });

  it('updateSong ignores unknown paths', () => {
    const l = lib({});
    expect(updateSong(l, 'nope', { status: 'mastered' })).toBe(l);
  });
});

describe('changeStatus', () => {
  const at = (day: string) => new Date(`${day}T12:00:00`);
  const base = () => {
    const lib = emptyLibrary();
    lib.songs['a.gp5'] = { ...newSong(at('2026-01-10')), status: 'wishlist' };
    return lib;
  };

  it('records the previous phase and the change on the first change', () => {
    const lib = changeStatus(base(), 'a.gp5', 'learning', at('2026-02-01'));
    expect(lib.songs['a.gp5'].status).toBe('learning');
    expect(lib.songs['a.gp5'].statusLog).toEqual([
      { date: '2026-01-10', status: 'wishlist' },
      { date: '2026-02-01', status: 'learning' },
    ]);
  });

  it('keeps only the last change of a day', () => {
    let lib = changeStatus(base(), 'a.gp5', 'learning', at('2026-02-01'));
    lib = changeStatus(lib, 'a.gp5', 'mastered', at('2026-03-01'));
    lib = changeStatus(lib, 'a.gp5', 'refresh', at('2026-03-01'));
    expect(lib.songs['a.gp5'].statusLog?.map((c) => c.status)).toEqual(['wishlist', 'learning', 'refresh']);
    // Changing back on the same day removes the day's entry entirely.
    lib = changeStatus(lib, 'a.gp5', 'learning', at('2026-03-01'));
    expect(lib.songs['a.gp5'].statusLog?.map((c) => c.status)).toEqual(['wishlist', 'learning']);
  });

  it('handles a change on the day the song was added', () => {
    // The status before stays as first entry, so the change itself is a real log entry (D12).
    let lib = changeStatus(base(), 'a.gp5', 'learning', at('2026-01-10'));
    expect(lib.songs['a.gp5'].statusLog).toEqual([
      { date: '2026-01-10', status: 'wishlist' },
      { date: '2026-01-10', status: 'learning' },
    ]);
    expect(statusChanges(lib, 'learning')).toEqual([{ song: 'a.gp5', date: '2026-01-10' }]);
    // a second change that day replaces the first one, not the "before" entry
    lib = changeStatus(lib, 'a.gp5', 'mastered', at('2026-01-10'));
    expect(lib.songs['a.gp5'].statusLog).toEqual([
      { date: '2026-01-10', status: 'wishlist' },
      { date: '2026-01-10', status: 'mastered' },
    ]);
  });

  it('ignores unchanged status and unknown songs', () => {
    const lib = base();
    expect(changeStatus(lib, 'a.gp5', 'wishlist')).toBe(lib);
    expect(changeStatus(lib, 'x.gp5', 'learning')).toBe(lib);
  });

  it('parses the log leniently and keeps it sorted', () => {
    const lib = parseLibrary(
      JSON.stringify({
        songs: {
          'a.gp5': {
            status: 'learning',
            statusLog: [
              { date: '2026-03-01', status: 'learning' },
              { date: 'yesterday', status: 'learning' },
              { date: '2026-01-01', status: 'nope' },
              { date: '2026-01-05', status: 'wishlist' },
            ],
          },
        },
      }),
    );
    expect(lib.songs['a.gp5'].statusLog).toEqual([
      { date: '2026-01-05', status: 'wishlist' },
      { date: '2026-03-01', status: 'learning' },
    ]);
  });
});

describe('file kinds', () => {
  it('recognizes tabs, PDFs and photos', () => {
    expect(isLibraryFile('a/Song.GP5')).toBe(true);
    expect(isLibraryFile('a/Etude.PDF')).toBe(true);
    expect(isLibraryFile('a/readme.txt')).toBe(false);
    expect(isLibraryFile('a/Danza.JPG')).toBe(true);
    expect(isLibraryFile('a/Danza.heic')).toBe(false);
    expect(isSheetFile('a/Danza.jpeg')).toBe(true);
    expect(isSheetFile('a/Song.gp')).toBe(false);
    expect(fileKind('x/Etude.pdf')).toBe('sheet');
    expect(fileKind('x/Danza.png')).toBe('sheet');
    expect(fileKind('x/Song.gpx')).toBe('tab');
    expect(fileTypeLabel('x/Song.gp5')).toBe('GP5');
    expect(fileTypeLabel('x/Etude.pdf')).toBe('PDF');
    expect(fileTypeLabel('x/Danza.jpeg')).toBe('JPEG');
  });

  it('hides songs with an excluded tag', () => {
    const s = { ...newSong(), tags: ['Metal', 'Solo'] };
    const f = { ...EMPTY_FILTER, exclude: ['Solo'] };
    expect(matchesFilter('m.gp5', s, f)).toBe(false);
    expect(matchesFilter('m.gp5', { ...s, tags: ['Metal'] }, f)).toBe(true);
    expect(matchesFilter('m.gp5', { ...s, tags: [] }, f)).toBe(true);
    // combines with the tag filter: Metal, but without Solo
    expect(matchesFilter('m.gp5', { ...s, tags: ['Metal'] }, { ...f, tags: ['Metal'] })).toBe(true);
    expect(matchesFilter('m.gp5', s, { ...f, tags: ['Metal'] })).toBe(false);
  });

  it('shows songs with all or any of several tags', () => {
    const s = { ...newSong(), tags: ['Metal', 'Deathcore'] };
    const all = { ...EMPTY_FILTER, tags: ['Metal', 'Deathcore'] };
    expect(matchesFilter('m.gp5', s, all)).toBe(true);
    expect(matchesFilter('m.gp5', { ...s, tags: ['Metal'] }, all)).toBe(false);
    const any = { ...all, tags: ['Deathcore', 'Thrash'], tagMode: 'any' as const };
    expect(matchesFilter('m.gp5', s, any)).toBe(true);
    expect(matchesFilter('m.gp5', { ...s, tags: ['Metal'] }, any)).toBe(false);
    // and still leaves out excluded tags
    expect(matchesFilter('m.gp5', s, { ...any, exclude: ['Metal'] })).toBe(false);
  });

  it('counts tag use with and without a file, and removes tags everywhere', () => {
    const lib = emptyLibrary();
    lib.songs['a.gp'] = { ...newSong(), tags: ['Metal', 'Old'] };
    lib.songs['b.gp'] = { ...newSong(), tags: ['Metal'] };
    lib.songs['gone.gp'] = { ...newSong(), tags: ['Old', 'Gone'] };
    const existing = new Set(['a.gp', 'b.gp']);
    expect(tagUsage(lib, existing)).toEqual([
      { tag: 'Gone', songs: 0, orphans: 1 },
      { tag: 'Metal', songs: 2, orphans: 0 },
      { tag: 'Old', songs: 1, orphans: 1 },
    ]);
    expect(byFrequency(tagUsage(lib, existing)).map((u) => u.tag)).toEqual(['Metal', 'Old', 'Gone']);
    expect(allTags(lib, existing)).toEqual(['Metal', 'Old']);
    expect(allTags(lib)).toEqual(['Gone', 'Metal', 'Old']);
    const next = removeTags(lib, ['Old', 'Gone']);
    expect(allTags(next)).toEqual(['Metal']);
    expect(next.songs['b.gp']).toBe(lib.songs['b.gp']);
  });

  it('removes several entries and keeps their sessions', () => {
    const lib = emptyLibrary();
    for (const p of ['a.gp', 'b.gp', 'c.gp']) lib.songs[p] = newSong();
    lib.sessions = ['a.gp', 'b.gp', 'c.gp'].map((song) => ({ song, start: '2026-12-01T10:00:00Z', end: '2026-12-01T10:05:00Z', maxTempoPercent: 100 }) as never);
    const next = removeSongs(lib, ['a.gp', 'c.gp']);
    expect(Object.keys(next.songs)).toEqual(['b.gp']);
    expect(next.sessions.map((s) => s.song)).toEqual(['a.gp', 'b.gp', 'c.gp']);
  });

  it('filters by file kind', () => {
    const s = newSong();
    const f = { ...EMPTY_FILTER, kind: 'sheet' as const };
    expect(matchesFilter('x/Etude.pdf', s, f)).toBe(true);
    expect(matchesFilter('x/Danza.jpg', s, f)).toBe(true);
    expect(matchesFilter('x/Song.gp5', s, f)).toBe(false);
    expect(matchesFilter('x/Song.gp5', s, { ...f, kind: 'tab' })).toBe(true);
  });
});

describe('photo folders and folder tags', () => {
  it('turns a folder with only photos into one item with ordered pages', () => {
    const { items, pages } = libraryItems([
      'Noten/Danza Española/10.jpg',
      'Noten/Danza Española/2.JPG',
      'Noten/Danza Española/1.png',
      'Noten/despacito.pdf',
      'Noten/Romanza.jpeg',
      'Cover.jpg',
      'Klassik/Lagrima.gp5',
    ]);
    expect(items).toEqual(['Cover.jpg', 'Klassik/Lagrima.gp5', 'Noten/Danza Española/', 'Noten/despacito.pdf', 'Noten/Romanza.jpeg']);
    expect(pages.get('Noten/Danza Española/')).toEqual(['Noten/Danza Española/1.png', 'Noten/Danza Española/2.JPG', 'Noten/Danza Española/10.jpg']);
    expect(pages.size).toBe(1);
  });

  it('keeps PDFs and tabs in a folder as single items', () => {
    const { items: mixed, pages: mixedPages } = libraryItems(['Etude/1.jpg', 'Etude/2.jpg', 'Etude/Etude.pdf'], new Set(['Etude/']));
    // a known photo folder stays one piece when a PDF is added; the PDF is an entry of its own
    expect(mixed).toEqual(['Etude/', 'Etude/Etude.pdf']);
    expect(mixedPages.get('Etude/')).toEqual(['Etude/1.jpg', 'Etude/2.jpg']);
    // unknown: a mixed folder lists every file
    expect(libraryItems(['Etude/1.jpg', 'Etude/Etude.pdf']).items).toEqual(['Etude/1.jpg', 'Etude/Etude.pdf']);
    const { items, pages } = libraryItems(['Workouts/a.pdf', 'Workouts/b.pdf', 'Metal/x.gp', 'Metal/y.gp5']);
    expect(items).toEqual(['Metal/x.gp', 'Metal/y.gp5', 'Workouts/a.pdf', 'Workouts/b.pdf']);
    expect(pages.size).toBe(0);
  });

  it('names a photo folder after the folder', () => {
    expect(displayTitle('Noten/Danza Española/')).toBe('Danza Española');
    expect(fileKind('Noten/Danza Española/')).toBe('sheet');
    expect(fileTypeLabel('Noten/Danza Española/')).toBe('PHOTOS');
  });

  it('tags new entries with their folder names', () => {
    expect(folderTags('Klassik/Tarrega/Lagrima.gp5')).toEqual(['Klassik', 'Tarrega']);
    expect(folderTags('Noten/Danza Española/')).toEqual(['Noten']);
    expect(folderTags('Song.gp5')).toEqual([]);
    const { library } = syncWithFiles(emptyLibrary(), ['Metal/Riff.gp5']);
    expect(library.songs['Metal/Riff.gp5'].tags).toEqual(['Metal']);
  });

  it('keeps the tags of existing entries', () => {
    const lib = { ...emptyLibrary(), songs: { 'Metal/Riff.gp5': { ...newSong(), tags: ['Own'] } } };
    expect(syncWithFiles(lib, ['Metal/Riff.gp5']).library.songs['Metal/Riff.gp5'].tags).toEqual(['Own']);
  });
});
