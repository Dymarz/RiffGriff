// English UI texts: the source for every language. src/i18n/de.tsx must have the same keys (tsc checks).
// Values are strings, or functions for texts with numbers, names or markup.
import type { ComponentChildren } from 'preact';

/** Entries and practice sessions in a library, for the "load library.json" question. */
type LibCount = { songs: number; sessions: number };

const s = (n: number) => (n === 1 ? '' : 's');

export const en = {
  nav: { today: 'Plan', library: 'Library', history: 'History' },
  duration: {
    min: (n: number) => `${n} min`,
    hours: (h: number, m: number) => (m ? `${h} h ${m} min` : `${h} h`),
  },
  top: {
    rescan: 'Scan the folder again',
    save: { saved: 'Saved', pending: 'Unsaved changes', saving: 'Saving…', error: 'Saving failed – retry' },
    saveTitle: 'Save library.json now',
    saveTitleBrowser: 'Your data is saved in this browser. Back it up in the library: “Download library.json”.',
    support: 'Support Riff ’n’ Griff on Ko-fi',
    help: 'Guide, imprint and privacy',
    theme: 'Theme',
    language: 'Language',
    switchFolder: 'Switch to another folder',
    more: 'More',
    menu: 'Help, language, theme and folder',
    close: 'Close',
    helpShort: 'Guide & help',
    supportShort: 'Support on Ko-fi',
    folder: 'Folder',
    settings: 'Settings',
    supportLink: 'Support',
    allSettings: 'All settings',
  },

  status: { wishlist: 'Wishlist', learning: 'Learning', mastered: 'Mastered', refresh: 'Needs refresh' },
  statusLabel: 'Status',
  sectionStatus: { new: 'New', learning: 'Learning', mastered: 'Mastered' },
  fileKind: { tab: 'Guitar Pro', sheet: 'PDF & photos' },
  photosLabel: 'PHOTOS',
  learningLimit: (n: number) =>
    `You're already learning ${n} songs. Fewer at a time usually works better, but nothing is blocked.`,

  time: {
    never: 'never',
    today: 'today',
    yesterday: 'yesterday',
    daysAgo: (n: number) => `${n} days ago`,
    daysShort: (n: number) => `${n} d`,
  },
  loop: {
    bar: (n: number) => `Bar ${n}`,
    bars: (a: number, b: number) => `Bars ${a}–${b}`,
    wholeSong: 'Whole song',
  },

  store: {
    saveFailed: (msg: string) => `Saving failed: ${msg}`,
    newer: 'library.json was saved by a newer version of Riff ’n’ Griff and was not touched. Reload the page (Ctrl+Shift+R) to get the newest version.',
    notLibrary: (file: string, msg: string) => `“${file}” is not a library.json (${msg}). Nothing was changed.`,
    mostlyOrphaned: (missing: number, total: number, folder: string) =>
      `${missing} of ${total} entries have no file in “${folder}”. Is this the right folder? Don’t delete the orphaned entries before you have checked.`,
    closeUnsaved: 'The last changes could not be saved. Close the folder anyway and lose them?',
    damaged: (file: string, msg: string) => `${file} is damaged and was left untouched (${msg}). Please repair or rename it.`,
    found: (n: number) => `Found ${n} new file${s(n)}`,
    noNew: 'No new files',
    scanFailed: (msg: string) => `Could not check the folder for new files: ${msg}`,
    otherFolder: (open: string, picked: string) => `That was “${picked}”, but “${open}” is open. Choose “${open}” to look for new files.`,
  },
  player: {
    track: (n: number) => `Track ${n}`,
    unsupported: 'Unsupported file format',
    drums: 'Drums',
    guitar: 'guitar',
    bass: 'bass',
    nString: (n: number, instrument: string) => `${n}-string ${instrument}`,
    nStrings: (n: number) => `${n} strings`,
  },

  resume: {
    title: 'Continue where you were',
    where: (page: string) => `You were in: ${page}`,
    textReopen: (name: string) => (
      <>
        Your browser asks once more for access to <strong>“{name}”</strong>.
      </>
    ),
    textPick: (name: string) => (
      <>
        This browser can only read <strong>“{name}”</strong> after you choose it again. Then you are back on this page.
      </>
    ),
    toStart: 'Go to the start page',
  },
  start: {
    whyTile: 'What the app does, with a tour',
    guideTile: 'Set up your folder and get going',
    backToStart: 'Start',
    tagline: 'Your own tabs and sheet music, with a clear plan for learning them.',
    accessDenied: 'Access to the folder was not granted.',
    unsupportedTitle: 'This browser can’t open a folder',
    unsupportedText:
      'Riff ’n’ Griff works with a folder of your tabs. On a computer Chrome, Edge, Firefox and Safari can open one, on Android Chrome, on iPhone and iPad any browser from iOS 18.4 on. This browser can’t.',
    unsupportedOpen: (host: string) => (
      <>
        Have a look around, then open <strong>{host}</strong> on your computer, in Chrome on Android, or on an iPhone or iPad with iOS 18.4 or later.
      </>
    ),
    copyLink: 'Copy link',
    copied: 'Link copied',
    openNamed: (name: string) => `Open “${name}”`,
    chooseAnother: 'Choose another folder',
    chooseAgain: (name: string) => `Choose “${name}” again`,
    choose: 'Choose your tab folder',
    hint: (
      <>
        Pick the folder with your Guitar Pro files, PDFs and photos of sheet music; subfolders are included. Riff ’n’
        Griff keeps tags, status and your practice log in a <code>library.json</code> inside that folder.
      </>
    ),
    hintBrowser: (
      <>
        Pick the folder with your Guitar Pro files, PDFs and photos of sheet music; subfolders are included. This
        browser can only read the folder, so Riff ’n’ Griff keeps tags, status and your practice log in the browser.
        Choose the folder again on each visit; back up your data in the library with “Download library.json”.
      </>
    ),
    uploadNote:
      'Your browser will ask whether to “upload” the files. Nothing leaves your computer: Riff ’n’ Griff reads them right here.',
    howTo: 'How to set it up',
    reading: 'Opening the folder…',
    sideLabel: 'Open your folder',
    collapse: 'Collapse',
    collapsePanel: 'Collapse panel',
    showPanel: 'Show panel',
    openFolder: 'Open folder',
  },

  video: {
    watch: 'Watch the 1-minute video',
    cardTitle: 'Watch: the app in 1 minute',
    cardSub: 'Play along, get faster, plan. With sound.',
    label: 'Riff ’n’ Griff in one minute (video)',
    close: 'Close video',
    editorTitle: 'New: the tab editor',
    editorSub: 'Fix it. Write it. Play it. 1:10 on YouTube ↗',
  },
  demo: {
    tryIt: 'Try the demo',
    tryHint: 'Example songs and a made-up practice history, nothing to set up. What you change stays in this browser.',
    loading: 'Loading the demo…',
    loadFailed: 'The demo could not be loaded. Check your connection and try again.',
    bar: (
      <>
        <strong>Demo</strong> with example data: the songs are public domain or written for Riff ’n’ Griff, the practice
        history is made up. What you change stays in this browser.
      </>
    ),
    barShort: (
      <>
        <strong>Demo</strong> with example data and a made-up history.
      </>
    ),
    restart: 'Start over',
    restartTitle: 'Throw away your changes and start again with the example data',
    restartConfirm: 'Start the demo over? Everything you changed or practised in the demo is lost.',
    ownFolder: 'Open your own folder',
  },

  library: {
    edit: 'Edit',
    filter: 'Filter',
    filterTitle: 'Filter and sort',
    removeFilter: 'Remove this filter',
    showSongs: (n: number) => `Show ${n} song${s(n)}`,
    all: 'All',
    fileType: 'File type',
    search: 'Search title, artist, tag…',
    allStatuses: 'All statuses',
    tagFilter: 'Tags',
    tagFilterTitle: 'Filter by tags: ✓ shows only songs with the tag, ✕ hides them',
    findTag: 'Find tag…',
    onlyWith: (tag: string) => `Only songs tagged “${tag}”`,
    hideWith: (tag: string) => `Hide songs tagged “${tag}”`,
    noTags: 'No tags',
    clearTags: 'Clear',
    manageTags: 'Manage tags…',
    removeFromFilter: (tag: string) => `Stop filtering by “${tag}”`,
    tagModeAll: 'all of',
    tagModeAny: 'any of',
    tagModeTitle: 'Songs need all of these tags or any one of them. Click to switch.',
    not: 'not',
    showAgain: (tag: string) => `Show songs tagged “${tag}” again`,
    readingTitles: (done: number, total: number) => `Reading titles ${done}/${total}…`,
    count: (a: number, b: number) => `${a} of ${b}`,
    scanning: 'Looking for new files…',
    rescan: '↻ Rescan',
    rescanTitle: 'Scan the folder for new files',
    rescanTitleBrowser: 'Choose the folder again to find new files',
    empty: 'This folder has no Guitar Pro files, PDFs or photos of sheet music yet.',
    emptyHint: 'Add Guitar Pro files (.gp3/.gp4/.gp5/.gpx/.gp), PDFs or photos of sheet music (.jpg/.png) and click “Rescan”.',
    col: { title: 'Title', artist: 'Artist', tags: 'Tags', status: 'Status', sections: 'Sections', last: 'Last practiced', minutes: 'Minutes' },
    tagTitle: 'Click: show only songs with this tag · Alt+click: hide them',
    editDetails: (title: string) => `Edit details of “${title}”`,
    clearFilters: 'Clear filters',
    sortBy: 'Sort by',
    sortOption: (col: string) => `Sort: ${col}`,
    detailsLabel: 'Details',
    photos: (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'}`,
    sectionsMastered: (a: number, b: number) => `${a}/${b} mastered`,
    close: 'Close',
    openPractice: 'Open and practice ▶',
    title: 'Title',
    artist: 'Artist',
    tags: 'Tags',
    commaSeparated: '(comma-separated)',
    source: 'Source',
    sourcePlaceholder: 'e.g. own transcription, URL, book',
    notes: 'Notes',
    file: 'File:',
    added: 'Added:',
    orphans: (n: number) => `${n} orphaned ${n === 1 ? 'entry' : 'entries'} (file not found)`,
    orphansText:
      'These entries in library.json belong to files that were moved, renamed or deleted. Deleting them keeps the practice time in your history.',
    selectAll: 'Select all',
    wrongFolderHint: (folder: string) =>
      `Most entries have no file in “${folder}”. If it is the wrong folder (or, in Firefox, another folder with the same name), these entries belong to the right one: don’t delete them.`,
    confirmWrongFolder: (folder: string) =>
      `Most entries have no file in “${folder}”. Maybe this is the wrong folder. Delete them anyway?`,
    deleteSelected: (n: number) => `Delete selected (${n})`,
    confirmDeleteMany: (n: number) => `Delete ${n} entries? Their practice time stays in your history.`,
    tagManager: (n: number, unused: number) => `Manage tags (${n}${unused ? `, ${unused} unused` : ''})`,
    tagManagerText:
      'Removes tags from every entry. “Unused” tags only sit on orphaned entries below; deleting those entries removes them too.',
    selectUnused: (n: number) => `Select unused (${n})`,
    unused: 'unused',
    songCount: (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`,
    removeTags: (n: number) => `Remove selected (${n})`,
    confirmRemoveTags: (n: number) => `Remove ${n} ${n === 1 ? 'tag' : 'tags'} from all entries?`,
    dataFolder: 'Your tags, status and practice log are saved in library.json in your folder.',
    dataBrowser:
      'This browser can’t write to your folder, so your tags, status and practice log are saved in the browser (your tabs stay on your disk). Clearing the browser’s site data, by hand or automatically when it closes, deletes them: download library.json now and then as a backup. With “Load library.json” you bring it back, or take over data from another computer.',
    download: '⤓ Download library.json',
    load: 'Load library.json…',
    confirmLoad: (name: string, next: LibCount, cur: LibCount, browser: boolean) =>
      `Load “${name}” (${next.songs} ${next.songs === 1 ? 'entry' : 'entries'}, ${next.sessions} practice session${s(next.sessions)})?\n\nIt replaces all tags, statuses and the practice log you have now (${cur.songs} ${cur.songs === 1 ? 'entry' : 'entries'}, ${cur.sessions} session${s(cur.sessions)}). ${browser ? 'A copy of the current data is kept in the browser.' : 'A copy of the current data is kept as library.backup.json in your folder.'}`,
    loaded: 'library.json loaded',
    confirmDelete: (p: string) => `Delete “${p}”? Its practice time stays in your history.`,
    type: {
      photoFolder: 'Sheet music (folder of photos)',
      photo: 'Sheet music (photo)',
      pdf: 'Sheet music (PDF)',
      tab: 'Guitar Pro tab',
    },
  },

  observation: {
    lately: 'Lately',
    progress: (from: number, to: number, days: number) =>
      `clean at ${to} % now, ${days < 14 ? `${days} days` : `${Math.round(days / 7)} weeks`} ago it was ${from} %.`,
    mastered: (days: number) => `mastered now, after ${days < 14 ? `${days} days` : `${Math.round(days / 7)} weeks`} of learning.`,
    forgotten: (days: number) => `you had it down once, but last played it ${days} days ago. Up for a round?`,
    mix: (tag: string, share: number, other: string, otherShare: number) => `${share} % of what you played was ${tag}, ${otherShare === 0 ? `no ${other} at all` : `${otherShare} % ${other}`}.`,
  },
  today: {
    planMenu: 'Plan options',
    removeShort: 'Remove from the plan',
    title: 'Plan',
    min: (n: number) => `${n} min`,
    done: 'Done',
    note: 'Note',
    save: 'Save',
    myRoutine: 'My routine',
    planToday: 'Plan for today',
    suggest: 'Suggestions',
    suggestTitle: 'A fresh plan from songs you are learning or refreshing',
    routineEmpty: 'No songs yet. Add several at once, for example all with one tag.',
    nothingPlanned: 'Nothing planned yet.',
    firstSteps: (
      <>
        To get suggestions, set a few songs to “Learning” in the <a href="#/library">library</a>, then click
        “Suggestions”. Or build <b>routines</b> with “+ New”, like playlists.
      </>
    ),
    noFiles:
      'This folder has no Guitar Pro files, PDFs or photos of sheet music (subfolders included). Choose another folder with the folder button at the top right.',
    undo: 'Undo',
    removed: (name: string) => `“${name}” removed`,
    replacedBySuggest: 'Today’s plan was replaced by suggestions.',
    nothingToSuggest: 'Nothing to suggest: set songs to “Learning” or “Refresh” in the library first.',
    nothingHint: (
      <>
        Let the app suggest a plan from the songs you are learning, or build <b>routines</b> with
        “+ New”, like playlists.
      </>
    ),
    addSongs: '+ Add songs',
    fillUp: '↻ Fill up with suggestions',
    fillUpTitle: 'Songs you are learning or refreshing, up to four on the list',
    editRoutine: 'Edit routine',
    timeHint: 'Set a time on an item to get a gentle hint in the player when it is up.',
    markUndone: 'Mark as not done',
    markDone: 'Mark as done',
    suggested: 'suggested',
    fileMissing: 'File not found in the folder',
    targetTitle: 'Target time: a hint in the player when it is up',
    targetTime: 'Target time',
    addTime: '+ time',
    again: 'Again',
    practice: 'Practice ▶',
    remove: (name: string) => `Remove ${name}`,
    section: 'Section',
    wholePiece: 'Whole piece',
    noTime: 'No time',
    routines: 'Routines',
    newRoutine: '+ New',
    newRoutineTitle: 'New routine',
    renameTitle: 'Rename routine',
    routineNameLabel: 'Name',
    routineNamePlaceholder: 'e.g. Metal or Gig in March',
    fromTag: 'Or start from a tag:',
    nextSongs: 'Next: songs',
    cancel: 'Cancel',
    rename: 'Rename…',
    duplicate: 'Duplicate',
    copyOf: (name: string) => `${name} (copy)`,
    moveLeft: 'Move left',
    moveRight: 'Move right',
    deleteRoutine: 'Delete routine',
    append: 'Add to today as well:',
    editingRoutine: 'You are editing the routine',
    songsFor: (name: string) => `Songs for “${name}”`,
    songsForToday: 'Songs for today',
    onlyToday: 'Changed for today only.',
    keepInRoutine: (name: string) => `Keep in “${name}”`,
    kept: (name: string) => `“${name}” updated`,
    reset: 'Reset',
    changesDropped: 'Today’s own changes were dropped.',
    keepHint: 'This list is for today only.',
    saveAsRoutine: 'Save as routine…',
    anotherSection: '+ another section',
  },
  gig: {
    prepare: 'Prepare a gig…',
    prepareTitle: (name: string) => `Prepare “${name}”`,
    intro: 'When is the gig? First you play every song once and say how it went. After that, the plan only shows what is up today.',
    date: 'Date',
    start: 'Start',
    changeDate: 'Date and dress rehearsal…',
    newDate: 'New date…',
    end: 'End gig mode',
    ended: 'Gig mode ended; the songs stay in the routine.',
    when: (date: string, left: number) => (left > 0 ? `${date} · ${left} ${left === 1 ? 'day' : 'days'} to go` : date),
    judging: (n: number, of: number) => `Taking stock: ${n} of ${of}`,
    playOnce: 'Play it through once, no practicing:',
    open: 'Open ▶',
    ok: 'Solid',
    okHint: 'Played it start to finish',
    spots: 'Some spots trip me up',
    spotsHint: 'I know which ones',
    unsure: 'Still shaky overall',
    unsureHint: 'No single spot: play it slowly from start to finish, then faster',
    big: 'Lots to do',
    bigHint: 'I need to learn it section by section',
    bigHintNoSections: 'It has no sections yet. Create some in the player to learn it piece by piece',
    later: 'Later',
    again: (name: string) => `↶ ${name} again`,
    judgeHint: 'This can take a few days. Your answers so far are saved.',
    allJudged: 'That was the last song. From now on you only see what is up today.',
    step: { slow: 'Slowly, start to finish without stopping', faster: 'A bit faster, start to finish without stopping' },
    whereStumbles: (name: string) => `Which spots in ${name} trip you up?`,
    spot: 'Spots',
    otherSpot: 'Other spots',
    spotPlaceholder: 'e.g. bars 17–24, going into the bridge',
    general: 'No single spot, more the whole song',
    notJudged: 'not judged yet',
    reserve: 'Reserve',
    finished: 'finished',
    oneRun: '1 of 2 runs',
    unsureShort: 'shaky overall',
    bigShort: 'lots to do',
    spotsOpen: (n: number) => (n === 0 ? 'ready for a run' : `${n} ${n === 1 ? 'spot' : 'spots'} open`),
    finishedOf: (n: number, of: number) => `${n} of ${of} finished`,
    finalDays: 'Nothing new from here on.',
    nothingOpen: 'Nothing left to learn. Just keep the songs warm.',
    onTrack: (need: number, have: number) => `You are on track: about ${need} practice ${need === 1 ? 'day' : 'days'} needed, you have ${have}.`,
    tight: 'Time is getting short.',
    tightText: (need: number, have: number, week: number) => `You need about ${need} practice ${need === 1 ? 'day' : 'days'} and have ${have} (at ${week} a week). Better to play fewer songs really well.`,
    reserveAsk: (names: string[]) => `Move ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''} to the reserve?`,
    reserved: (n: number) => `${n} ${n === 1 ? 'song is' : 'songs are'} in reserve now. You can bring them back any time.`,
    markReserve: 'Move to the reserve',
    reserveHint: 'Doesn’t count anymore, but stays here',
    backInSet: 'Back into the set',
    focusToday: 'Your focus today',
    runThrough: 'Start to finish without stopping',
    tickHint: 'Tick off a spot once you play it cleanly.',
    runHint: 'All spots are clean. Now play it start to finish.',
    changeSpots: 'Change spots',
    otherSong: 'Pick another song',
    whichFocus: 'Which song do you want to focus on?',
    parkHint: 'The current song keeps its progress.',
    noOther: 'No other song is open.',
    ranOnce: (name: string) => `First run of ${name} done`,
    secondLater: 'Nice. The second run comes on another day, then the song counts as finished.',
    polishOn: 'Keep polishing it',
    polishHint: 'Sound, dynamics, transitions',
    nextSong: 'Next song',
    firstRunDone: 'First run done. The second one comes up on another day. Until then, polish as much as you like.',
    isFinished: 'This song is finished. Polish it as much as you like.',
    polishingSince: (n: number) => `Polishing: day ${n}.`,
    slack: (n: number) => `You have about ${n} spare ${n === 1 ? 'day' : 'days'} for it.`,
    noSlack: 'No time to spare right now. Better move on to the next song.',
    polish: { sound: 'Sound', dynamics: 'Dynamics', timing: 'Timing', transitions: 'Transitions' },
    toNext: 'On to the next song',
    polished: 'Done polishing',
    allReady: 'All songs are ready',
    allReadyHint: 'From now on, just keep them warm and enjoy playing.',
    secondRun: 'Second run, start to finish',
    keepWarm: 'Keep warm, play it through once',
    wentThrough: 'Got through it',
    stumbled: 'Got stuck',
    nowFinished: 'Finished! Two runs on two days.',
    warmDone: 'Done for today.',
    backToOpen: (name: string) => `${name} is open again.`,
    waiting: (n: number) => `${n} ${n === 1 ? 'song is' : 'songs are'} waiting. Not your problem today.`,
    allSongs: 'All songs',
    unfold: 'Show all ▾',
    fold: 'Fold ▴',
    groupOpen: 'Open',
    groupOnce: 'Played through once',
    groupDone: 'Finished',
    inFocus: 'in focus',
    takeFocus: 'Focus on this song',
    stumblesAgain: 'Needs work again',
    rehearsal: 'Dress rehearsal',
    rehearsalHint: 'On these days the plan shows the whole set instead of one song.',
    rehearseFor: (n: number) => (n === 0 ? 'None' : n === 1 ? 'The day before' : n === 7 ? 'Last week' : `Last ${n} days`),
    skipRehearsal: 'Skip the dress rehearsal',
    rehearsalSkipped: 'Dress rehearsal skipped. The plan shows one song in focus again.',
    wholeSet: 'The whole set, in order',
    wholeSetHint: 'Keep going when you slip, like on stage. Too much at once? Play one half today and the other tomorrow.',
    warmUp: 'Warm up, breathe, go',
    gigToday: 'Today is the gig. Have fun!',
    over: 'How was the gig?',
    overHint: 'The preparation is over. The routine and its songs stay.',
  },
  picker: {
    search: 'Search title, artist or tag',
    tagOnly: (tag: string) => `Only songs with “${tag}”`,
    tagHide: (tag: string) => `Hide songs with “${tag}”`,
    tagClear: (tag: string) => `Stop filtering by “${tag}”`,
    clear: 'Clear filter',
    sort: 'Sort',
    byTitle: 'By title',
    byNeglected: 'Longest not practiced',
    tickAll: (n: number) => `Tick all ${n}`,
    addSongs: (n: number) => (n === 0 ? 'Add' : `Add ${n} ${n === 1 ? 'song' : 'songs'}`),
    added: (n: number) => `${n} ${n === 1 ? 'song' : 'songs'} added`,
    alreadyIn: 'already in',
    none: 'No songs match this filter.',
    more: (n: number) => `… and ${n} more. Search or pick a tag to narrow the list.`,
    summary: (n: number, min: number) => `${n} ${n === 1 ? 'item' : 'items'} · about ${min} min`,
    listEmpty: 'Still empty. Click songs on the left.',
    dragHint: 'drag to sort',
    dragTitle: 'Drag to sort (or arrow keys)',
    move: (name: string) => `Move ${name}`,
  },
  plan: {
    fileNotFound: 'File not found',
    bar: (n: number) => `bar ${n}`,
    bars: (a: number, b: number) => `bars ${a}–${b}`,
    clean: (n: number) => `clean ${n}%`,
    played: (n: number) => `played back ${n}%`,
    section: (name: string) => `Section ${name}`,
    sheetPage: (n: number) => `Sheet music · page ${n}`,
    sheetStart: 'Sheet music · from the start',
    leftOff: 'From where you left off',
    needsRefresh: 'Needs refresh',
    notPracticedFor: (n: number) => `Needs refresh · not practiced for ${n} days`,
    labelSongs: (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`,
  },
  nudge: {
    on: (min: number, title: string) => (
      <>
        ◷ <b>{min} min</b> on {title}.
      </>
    ),
    next: (title: string) => (
      <>
        Next: <b>{title}</b>
      </>
    ),
    last: 'That was the last item on today’s plan.',
    nextButton: 'Next ▶',
    doneButton: 'Done ✓',
    stay: 'Stay a bit',
  },

  clickKit: {
    sound: 'Sound (click to try)',
    kits: { hihat: 'Hi-hat', woodblock: 'Woodblock', claves: 'Claves', sidestick: 'Side stick', metronome: 'Metronome' } as Record<
      'hihat' | 'woodblock' | 'claves' | 'sidestick' | 'metronome',
      string
    >,
    shared: 'For both metronomes on this device.',
    sharedShort: '(both metronomes, this device)',
    build: 'Build your own metronome…',
    ownHint: 'Own metronome: its grid sets sounds, steps and accents.',
    title: 'Metronome',
    ownIntro: 'Build your own metronome from drum sounds with “+ New”: rows are sounds, columns the steps of a bar, several sounds at once.',
    newKit: '+ New',
    newName: (n: number) => `My metronome ${n}`,
    limit: (n: number) => `Up to ${n} own metronomes.`,
    name: 'Name',
    delete: 'Delete metronome',
    deleteConfirm: 'Yes, delete',
    cancel: 'Cancel',
    play: 'Play',
    stop: 'Stop',
    tempo: 'Tempo to try',
    slower: 'Slower',
    faster: 'Faster',
    meter: 'Time signature',
    saved: 'Own grid saved',
    noteValue: 'Note value',
    noteValues: { 1: 'Quarters (beats only)', 2: 'Eighths', 3: 'Triplets', 4: 'Sixteenths' } as Record<1 | 2 | 3 | 4, string>,
    addSound: 'Add a sound',
    addShort: 'Sound',
    removeRow: (drum: string) => `Remove ${drum}`,
    cell: (drum: string, beat: number, step: number, steps: number) => (step === 0 ? `${drum}, beat ${beat}` : `${drum}, beat ${beat}, step ${step + 1} of ${steps}`),
    accentNote: 'The one sounds loudest, beats louder than the steps between them.',
    derived: (meter: string) => `No grid of its own for ${meter} yet: this is the grid you changed last, carried over (its first beat on the one, its second on the others). Change something to keep it.`,
    resetMeter: 'Remove this grid',
    drums: {
      kick: 'Bass drum', snare: 'Snare', sidestick: 'Side stick', clap: 'Clap', hihat: 'Hi-hat', pedalhat: 'Pedal hi-hat', sticks: 'Sticks', claves: 'Claves',
      woodhi: 'Woodblock high', woodlo: 'Woodblock low', click: 'Metronome click', bell: 'Metronome bell', cowbell: 'Cowbell', tambourine: 'Tambourine', shaker: 'Shaker',
    } as Record<'kick' | 'snare' | 'sidestick' | 'clap' | 'hihat' | 'pedalhat' | 'sticks' | 'claves' | 'woodhi' | 'woodlo' | 'click' | 'bell' | 'cowbell' | 'tambourine' | 'shaker', string>,
  },
  tabClick: {
    options: 'Metronome sound',
    accents: 'Accents',
    accentModes: { none: 'None', bar: 'Bar start', beats: 'Main beats' } as Record<'none' | 'bar' | 'beats', string>,
    accentHint: 'Bar start: the first beat higher and louder. Main beats: in 6/8 or 7/8 also the start of each group.',
    volume: 'Volume',
    note: 'The time signature comes from the tab. Count-in keeps its own click.',
  },
  newPiece: {
    button: '+ New',
    buttonTitle: 'Start a new piece from scratch and write it in the editor',
    title: 'Title',
    untitled: 'New piece',
    instrument: 'Instrument',
    instruments: { guitar: 'Guitar', bass: 'Bass' } as Record<'guitar' | 'bass', string>,
    last: (what: string) => `Last: ${what}`,
    lastTitle: 'The settings of your last new piece',
    folder: 'Folder',
    topFolder: '(Top folder)',
    summary: (file: string, meter: string, tempo: number, bars: number) => (
      <>
        Creates <strong>{file}</strong>: {meter}, tempo {tempo}, {bars} empty bars. Everything else you set in the editor.
      </>
    ),
    readOnly: 'The app can only read this folder: saving in the editor downloads the file. Put it into your folder then.',
    create: 'Create and edit',
    error: (msg: string) => `Couldn’t create the file: ${msg}`,
    section: 'Piece',
    sectionTitle: 'Title, instrument, tuning, key, time and tempo of the piece',
    artist: 'Artist',
    optional: 'optional',
    tuning: 'Tuning',
    tunings: {
      standard: 'Standard', dropD: 'Drop D', halfDown: 'Half step down', dadgad: 'DADGAD', openG: 'Open G',
      bass4: 'Standard', bassDropD: 'Drop D', bass5: '5 strings',
    } as Record<string, string>,
    ownTuning: 'Own',
    capo: 'Capo',
    noCapo: 'none',
    key: 'Key',
    keyName: (k: number) => `${['C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯'][k + 7]} major / ${['A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'][k + 7]} minor`,
    meter: 'Time',
    tempo: 'Tempo',
    fromStart: 'Applies from bar 1 up to the first change in the piece.',
    lost: (n: number) => `${n} note${s(n)} wouldn’t fit – nothing changed.`,
    hint: 'An empty piece. Press N or “✎ Enter notes”, then type A–G or click into the staff. New bars come as you go.',
  },
  editor: {
    edit: 'Edit',
    editTitle: 'Edit the notes of this file',
    back: '← Song',
    backTitle: 'Back to the song',
    bar: (n: number, total: number) => `Bar ${n} of ${total}`,
    track: 'Track',
    view: 'Show',
    durations: ['Whole', 'Half', 'Quarter', 'Eighth', '16th'],
    durationShort: ['1/1', '1/2', '1/4', '1/8', '1/16'],
    durationTitle: (name: string, key: number) => `${name} note (${key})`,
    dot: 'Dot',
    dotTitle: 'Dotted (.)',
    tuplet: 'Triplet',
    tupletTitle: 'Make the selected notes a triplet, or plain again (T). Mark notes with Shift ← → first to choose them.',
    tupletInputTitle: 'Type triplets: the next notes go into triplet rests (T)',
    tuplets: {
      label: 'Tuplet',
      labelTitle: 'Notes in another ratio: 3 in the time of 2, 5–7 in the time of 4',
      title: (n: number) => (n === 3 ? 'Triplet: 3 in the time of 2' : `${n} in the time of 4`),
      plainTitle: 'Plain again',
      marked: (n: number) => `${n} notes marked · Esc`,
    },
    arcs: {
      label: 'Arc',
      tie: 'Tie',
      tieTitle: 'Tie this note to the same pitch in the next beat, also across the bar line (L). Again: untie.',
      slur: 'Slur',
      slurTitle: 'Slur over the marked notes, or from this note to the next (Shift+L). Again: remove it. On one string it’s a hammer-on (H) or pull-off (P).',
      tieNeedsNote: 'Select a note to tie.',
      cantTie: "Can't tie it: there is no next beat, or the note doesn't fit there.",
      cantSlur: 'A slur needs notes at both ends: mark them with Shift ← →.',
    },
    input: 'Enter notes',
    inputTitle: 'Note input (N): type A–G or click into the staff to write new notes; Esc ends it',
    inputHint: (length: string, voice: number) => `Entering notes · ${length} · voice ${voice} · type A–G or click into the staff (Esc: done)`,
    length: 'Length of the selected note',
    inputLength: 'Length of new notes',
    up: 'Up a step in the key (↑)',
    down: 'Down a step in the key (↓)',
    sharp: 'A semitone up (Shift ↑)',
    flat: 'A semitone down (Shift ↓)',
    insert: '+ Rest',
    insertTitle: 'Insert a rest after it (Insert)',
    delete: 'Delete',
    deleteTitle: 'Delete the note; on a rest: remove the rest (Del)',
    undo: 'Undo',
    undoTitle: 'Undo (Ctrl+Z)',
    redo: 'Redo',
    redoTitle: 'Redo (Ctrl+Y)',
    save: 'Save',
    saveTitle: 'Save into the folder (Ctrl+S). The first save keeps the original in .riffgriff/originals.',
    saveAsTitle: (name: string) => `Save as ${name} next to the original (Ctrl+S): the editor writes Guitar Pro 7 (.gp)`,
    download: 'Download .gp',
    downloadTitle: 'This browser can only read the folder: download the edited file (Ctrl+S)',
    saving: 'Saving…',
    saved: (name: string) => `Saved: ${name}`,
    savedAs: (name: string) => `Saved as ${name}; the original is unchanged`,
    downloaded: (name: string) => `Downloaded ${name}`,
    saveError: (msg: string) => `Could not save: ${msg}`,
    unsaved: 'Not saved yet',
    leaveConfirm: 'Leave the editor? Your changes are not saved.',
    selected: 'Selected',
    noSelection: 'Click a note or a rest.',
    rest: 'Rest',
    /** Note names as the language writes them (German: H for B, B for B♭). */
    noteName: (name: string) => name,
    voice: (n: number) => `voice ${n}`,
    removeNote: 'Remove this note',
    voiceGroup: 'Voice',
    voiceShort: (n: number) => `Voice ${n}`,
    voiceTitle: (n: number) => `Write in voice ${n} (V switches): notes of their own length at the same time, e.g. a bass under eighths`,
    toVoiceTitle: 'Move this note into the other voice, where it gets a length of its own (Shift+V)',
    voiceBusy: (n: number) => `Voice ${n} already has a note sounding there (or no room).`,
    noRoom: 'No room in the bar for that: shorten or remove the notes after it first.',
    stringsLabel: 'String · fret',
    strings: 'String',
    stringShort: (string: number, fret: number) => `${string} · ${fret}`,
    stringTitle: (string: number, fret: number) => `Play it on string ${string}, fret ${fret} (S: next string)`,
    addNote: 'Note',
    addNoteTitle: 'Add a note to this chord: then type its letter A–G (or Shift + letter right away)',
    addNoteHint: 'Shift A–G · Ctrl ↑ ↓ octave',
    addNoteNow: 'Type the letter A–G (Esc: cancel)',
    hints: 'Bars',
    allGood: 'All bars add up.',
    barProblem: (bar: number, voice: number, got: string, expected: string) => `Bar ${bar}, voice ${voice}: ${got} instead of ${expected} beats`,
    jump: 'Go',
    keys: 'Keys',
    keyList: [
      ['← →', 'Previous / next'],
      ['↑ ↓', 'Step in the key'],
      ['Shift ↑ ↓', 'Semitone'],
      ['N', 'Enter notes on/off'],
      ['T', 'Triplet on/off'],
      ['L', 'Tie to the next note'],
      ['Shift L', 'Slur'],
      ['O', 'Original on/off'],
      ['+ −', 'Notation larger/smaller'],
      ['K', 'Check bars on/off'],
      ['Enter', 'Bar is right (checking)'],
      ['Page ↑ ↓', 'Turn the original'],
      ['A–G', 'Set the note (entering: new note)'],
      ['Shift A–G', 'Add to the chord'],
      ['Ctrl ↑ ↓', 'Octave up / down'],
      ['S', 'Other string (tab)'],
      ['V', 'Voice 1 / 2'],
      ['Shift V', 'Note into the other voice'],
      ['1–5', 'Length'],
      ['.', 'Dot'],
      ['Del', 'Delete'],
      ['Insert', 'Insert rest'],
      ['Shift ← →', 'Mark notes and bars (Ctrl: bar by bar)'],
      ['Ctrl C / X / V', 'Copy / cut / paste bars'],
      ['Ctrl Shift V', 'Overwrite bars'],
      ['Ctrl Insert', 'Empty bar after (Shift: before)'],
      ['Ctrl Del', 'Delete bars'],
      ['Esc', 'Unmark'],
      ['Ctrl Z / Y', 'Undo / redo'],
      ['Ctrl S', 'Save'],
    ] as [string, string][],
    cantPlay: 'No free string reaches that note.',
    phone: 'The editor needs a computer: a keyboard and a large screen.',
    notTab: 'Only Guitar Pro files can be edited.',
    loading: 'Loading…',
    nothingToSave: 'Nothing changed yet: nothing to save.',
    zoomTitle: (larger: boolean) => `${larger ? 'Larger' : 'Smaller'} notation (${larger ? '+' : '−'}, Ctrl + wheel)`,
    check: {
      toggle: 'Check bars',
      toggleTitle: 'Go through the score bar by bar and tick each one that matches the original (K)',
      title: 'Bar check',
      progress: (n: number, total: number) => `${n} of ${total} bars checked`,
      barProblem: "this bar doesn't add up",
      ok: 'Bar is right',
      okTitle: 'Tick this bar and go to the next unchecked one (Enter)',
      notOk: 'Untick bar',
      notOkTitle: 'Take the tick off this bar (Shift + Enter)',
      nextUnchecked: 'Next unchecked',
      nextProblem: 'Next bar that doesn\'t add up',
      cell: (n: number, ok: boolean, bad: boolean) => `Bar ${n}${ok ? ', checked' : ''}${bad ? ", doesn't add up" : ''}`,
      allDone: 'All bars checked.',
    },
    originalButton: 'Original',
    originalTitle: 'Show the photos or PDF you are checking against beside the score (O)',
    original: {
      title: 'Original',
      pickTitle: 'Choose the original',
      pickHint: 'Tick the pages of this piece in reading order (the numbers show it). They are shown as one run of pages and remembered for this song.',
      search: 'Search sheet music',
      none: 'There are no photos or PDFs in this folder. Pick them from the computer below.',
      hiddenTitle: 'Photo folders',
      hiddenHint: 'Folders whose names start with a dot (e.g. .fotos) stay out of the library; their photos are only offered here.',
      libraryTitle: 'In the library',
      noMatch: 'Nothing matches the search.',
      ticked: (n: number, total: number) => `${n} of ${total}`,
      all: 'All',
      none2: 'None',
      allTitle: 'Tick every photo in this folder, in reading order',
      noneTitle: 'Untick every photo in this folder',
      fromComputer: 'Photos or PDFs from the computer…',
      fromComputerHint: 'Shown for this visit only: this browser can’t remember files outside the folder.',
      fromComputerRemembered: 'Anywhere on this computer, in reading order by file name. Remembered for this song on this computer; if you move the files, pick them again.',
      fileTypes: 'Photos and PDFs',
      askAccess: (n: number) => `The browser asks once per visit before showing files from outside the folder (${n === 1 ? 'one file' : `${n} files`}).`,
      allow: 'Show the original',
      moved: 'The files are no longer where they were (moved or deleted). Choose them again.',
      cancel: 'Cancel',
      use: (n: number) => (n > 1 ? `Show these ${n}` : 'Show'),
      change: 'Choose another original',
      page: (n: number, total: number) => `${n} / ${total}`,
      prevPage: 'Previous page (PageUp)',
      nextPage: 'Next page (PageDown)',
      zoomIn: 'Zoom in (Ctrl + wheel)',
      zoomOut: 'Zoom out (Ctrl + wheel)',
      fitWidth: 'Fit to width',
      close: 'Hide the original (O)',
      resize: 'Drag to resize',
      error: (msg: string) => `Couldn't open it: ${msg}`,
    },
    bars: {
      one: (n: number) => `Bar ${n}`,
      range: (a: number, b: number) => `Bars ${a}–${b}`,
      marked: (n: number) => `${n} bars marked · Esc`,
      markHint: 'Shift ← → or Shift-click marks more.',
      fromBar: (n: number) => `From bar ${n}`,
      fromBarHint: 'Time, tempo and key from here up to the next change. Bar 1: under “Piece”.',
      removeChange: 'Remove this change: go on like the bar before',
      copy: 'Copy',
      copyTitle: 'Copy these bars with every track (Ctrl+C)',
      cut: 'Cut',
      cutTitle: 'Copy these bars and delete them (Ctrl+X)',
      paste: 'Paste',
      pasteTitle: (n: number, after: number) => `Insert ${n === 1 ? 'the copied bar' : `the ${n} copied bars`} after bar ${after} (Ctrl+V)`,
      nothingCopied: 'Copy bars first (Ctrl+C).',
      overwrite: 'overwrite',
      overwriteTitle: (from: number) => `Write the copied bars over bar ${from} and the ones after it (Ctrl+Shift+V)`,
      clip: (n: number) => `Copied: ${n === 1 ? '1 bar' : `${n} bars`}`,
      before: 'Bar before',
      beforeTitle: 'Insert an empty bar before (Ctrl+Shift+Insert)',
      after: 'Bar after',
      afterTitle: 'Insert an empty bar after (Ctrl+Insert)',
      remove: 'Delete',
      removeTitle: 'Delete these bars from every track (Ctrl+Del)',
      copied: (n: number) => `${n === 1 ? '1 bar' : `${n} bars`} copied`,
      lastBar: "The last bar can't be deleted.",
      sectionsRemoved: (n: number) => (n === 1 ? 'A practice section lost all its bars and was removed.' : `${n} practice sections lost all their bars and were removed.`),
    },
    repeat: {
      title: 'Repeat',
      repeat: (bars: string) => `Repeat ${bars.replace(/^B/, 'b')}`,
      repeatTitle: 'Put repeat signs around these bars (marked with Shift ← → or Shift-click)',
      count: 'How often',
      countTitle: (n: number) => `Played ${n} times in all`,
      less: 'Play it once less',
      more: 'Play it once more',
      remove: 'remove',
      removeTitle: 'Take the repeat signs and voltas away (the bars stay)',
      volta: 'Ending',
      voltaTitle: (n: number, bars: string) => `${bars}: played the ${n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`} time (volta ${n}.)`,
      order: 'Played',
      orderTitle: 'The bars in the order they are played',
      overlaps: (bars: string) => `That overlaps the repeat of ${bars.replace(/^B/, 'b')}.`,
      cant: "Can't repeat these bars.",
    },
    lossNote: 'Saving writes what alphaTab understands; rare Guitar Pro details (sound settings, some effects) may get lost. The first save keeps the original.',
  },
  song: {
    drawerTabs: { practice: 'Practice', sections: 'Sections', sound: 'Sound', notes: 'Notes' },
    editSections: 'Edit',
    editDone: 'Done',
    restShort: 'Rest after loop',
    focus: 'Focus mode: only the score',
    focusExit: 'Leave focus mode',
    wholeSong: 'Whole song',
    sectionPick: 'Section to loop',
    cleanShort: '✓ Clean',
    notationView: 'Show',
    notationViews: { both: 'Notation + tab', score: 'Notation', tab: 'Tab' },
    notationViewTitle: 'Standard notation, tab or both (for all songs)',
    notationSize: 'Size',
    notationSmaller: 'Smaller notation (more bars on screen)',
    notationLarger: 'Larger notation',
    player: 'Player',
    toStart: 'Back to the start (Esc)',
    loopBarsLong: (from: number, to: number) => `⟳ Bars ${from}–${to}`,
    loopOptions: 'Loop bars and rest',
    loopHint: 'Or drag across bars in the tab; Shift-click extends.',
    sound: 'Sound',
    soundTitle: 'Track, mix, capo and guitar sound',
    capoShort: (fret: number) => (fret ? `Capo ${fret}` : 'No capo'),
    panelHide: 'Hide side panel',
    panelShow: 'Show side panel',
    keys: 'Keyboard shortcuts (?)',
    loopBars: (from: number, to: number) => `⟳ ${from}–${to}`,
    moreControls: 'More controls, sections and notes',
    readError: (msg: string) => `Could not read file: ${msg}`,
    cleanSections: (tempo: number, names: string) => `✓ Clean at ${tempo}%: ${names}`,
    cleanSession: (tempo: number) => `✓ Clean at ${tempo}%, saved with this practice session`,
    notFound: 'Song not found',
    notInFolder: 'is not in the folder (anymore).',
    backToLibrary: 'Back to the library',
    loadingTab: 'Loading tab…',
    error: (msg: string) => `Error: ${msg}`,
    sections: 'Sections',
    notes: 'Notes',
    notesPlaceholder: 'Fingerings, tricky spots, goals…',
    help: (
      <>
        <b>Loop:</b> drag across bars, Shift-click to extend.
        <br />
        <b>Keys:</b> Space play/pause · L loop on/off · +/− tempo · Esc back to start · T timer · C clean · F focus · S mute music
      </>
    ),
    keySpace: 'Space',
    pause: '❚❚ Pause',
    play: '▶ Play',
    barOf: (a: number, b: number) => `Bar ${a} / ${b}`,
    loadingSounds: 'Loading sounds…',
    muteMusic: 'Mute the music (S): the cursor and the metronome keep going',
    unmuteMusic: 'Music on again (S)',
    musicMuted: 'Music muted',
    music: 'Music',
    musicOn: 'On',
    musicOff: 'Muted',
    loopTitle: 'Loop on/off (L)',
    selectBarsFirst: 'Select bars in the tab first',
    loop: '⟳ Loop',
    bars: 'Bars',
    to: 'to',
    removeLoop: 'Remove loop',
    stop: 'Stop (Esc)',
    loopFrom: 'Loop from bar',
    loopTo: 'Loop to bar',
    tempo: 'Tempo',
    restTitle: 'Bars of silence before the loop starts again',
    restLabel: 'Rest between repetitions',
    noRest: 'No rest',
    rest: (n: number) => `Rest ${n} bar${s(n)}`,
    slower: 'Slower (−)',
    faster: 'Faster (+)',
    resetTempo: 'Double-click to reset to 100%',
    metronome: 'Metronome',
    countIn: 'Count-in',
    trainerTitle: 'Raise the tempo step by step',
    trainer: 'Tempo trainer',
    /** Button in the control bar; short where the bar would otherwise wrap. */
    trainerButton: 'Tempo trainer',
    trackTitle: (kind: string) => `Track: ${kind}`,
    track: 'Track',
    capoSound: 'Capo',
    capoTitle: (capo: number) =>
      capo
        ? `The tab is written for capo ${capo}. Choose how playback should sound, e.g. without capo or on another fret. The tab itself stays as written.`
        : 'Playback as with a capo on this fret: everything sounds that many semitones higher. The tab itself stays as written.',
    capoAsWritten: (capo: number) => (capo ? `${capo} (as written)` : 'None (as written)'),
    capoAt: (fret: number) => `Fret ${fret}`,
    capoNone: 'None',
    guitarLabel: 'Guitar',
    guitarTitle: 'Play the guitar tracks with another sound. Bass and drums stay.',
    guitarSounds: { tab: 'As in the tab', steel: 'Acoustic (steel)', nylon: 'Nylon', clean: 'Clean electric', crunch: 'Crunch', distorted: 'Distorted' },
    mixTitle: 'Mute or solo tracks',
    mix: 'Mix',
    mixLabel: 'Track mix',
    shown: 'shown',
    mute: 'Mute',
    solo: 'Solo',
    playAlongTitle: 'Play along: everything but the track you see',
    playAlong: 'Play along',
    onlyThis: 'Only this track',
    reset: 'Reset',
    timerOnTitle: 'Practice time counts even without playback. Click to stop (T).',
    timerOffTitle:
      'Practice time counts while the tab plays. Click to also count without playback, e.g. when you play along without pressing Play (T).',
    timerOn: 'Timer on',
    timer: 'Timer',
  },
  sections: {
    label: 'Sections',
    chipTitle: (bars: string, status: string) => `${bars} · ${status}. Click to loop, Shift-click to chain.`,
    cleanTitle: (tempo: number) => `Played it cleanly at ${tempo}%? Confirm it (C). Only confirmed tempos count as your best.`,
    cleanAt: (tempo: number) => `✓ Clean at ${tempo}%`,
    exists: (bars: string) => `${bars} is already a section`,
    addTitle: (bars: string) => `Add ${bars} as a section`,
    add: '+ Add loop as section',
    importMarkers: (n: number) => `Import ${n} ${n === 1 ? 'marker' : 'markers'}`,
    empty:
      'Split the song into parts like Intro, Verse or Solo and track each one separately. Select bars in the tab, then add the loop as a section.',
    loopThis: 'Loop this section',
    name: 'Section name',
    delete: 'Delete section',
    confirmDelete: (name: string) => `Delete section “${name}”?`,
    bars: 'Bars',
    status: 'Section status',
    bestTitle: (last: number | undefined) =>
      `Highest tempo you confirmed with “✓ Clean”${last ? `. Last played back at ${last}%.` : '.'}`,
    clean: (n: number) => `Clean ${n}%`,
    played: (n: number) => `Played back ${n}%`,
    notPlayed: 'Not confirmed yet',
    footer: 'Played a loop cleanly? Press ✓ on its chip above the score (or C): it counts for every section the loop covers. Shift-click to chain sections.',
  },
  trainer: {
    title: 'Tempo trainer',
    bars: (a: number, b: number) => `bars ${a}–${b}`,
    wholeSong: 'the whole song (no loop set)',
    from: 'From',
    to: 'to',
    every: '% every',
    loops: (n: number): string => (n === 1 ? 'repetition' : 'repetitions'),
    stop: 'Stop trainer',
    start: 'Start trainer',
    loopsWhat: (what: string) => `Loops ${what}`,
    repetition: (n: number, of: number, tempo: number) => `Repetition ${n} of ${of} at ${tempo}%`,
    reached: (tempo: number) => `Target reached: ${tempo}%`,
  },
  sheet: {
    player: 'Pages and timer',
    moreControls: 'Metronome, view and notes',
    openError: (photo: boolean, msg: string) => `Could not open ${photo ? 'the photos' : 'the PDF'}: ${msg}`,
    notFound: 'Sheet music not found',
    pages: (a: number, b: number) => `Pages ${a}–${b}`,
    page: (n: number) => `Page ${n}`,
    fitPage: 'Fit page',
    fitWidth: 'Fit width',
    kindPhotos: 'Sheet music (photos)',
    kindPhoto: 'Sheet music (photo)',
    kindPdf: 'Sheet music (PDF)',
    notesTitle: 'Show or hide the notes',
    notes: 'Notes',
    pause: 'Pause',
    resume: 'Resume',
    startPractice: 'Start practice',
    prevPage: 'Previous page',
    prevTitle: '← or Page Up',
    nextPage: 'Next page',
    nextTitle: '→ or Page Down',
    cleanTitle: 'Greyscale with more contrast, so the paper turns white',
    cleanUp: 'Clean up',
    view: 'View',
    standTitle: 'Pages side by side, turned together',
    stand: 'Music stand',
    scrollTitle: 'All pages in one column',
    scroll: 'Scroll',
    zoomOut: 'Zoom out',
    zoomOutTitle: 'Zoom out (−)',
    zoom: 'Zoom',
    zoomIn: 'Zoom in',
    zoomInTitle: 'Zoom in (+)',
    loading: 'Loading…',
    keys: (turn: boolean) => (
      <>
        <b>Keys:</b> {turn && '← → or Page Up/Down turn pages · '}Space starts/pauses the timer · M metronome · +/− zoom
      </>
    ),
  },
  metronome: {
    title: 'Metronome on/off (M)',
    label: 'Metronome',
    slower: 'Slower',
    faster: 'Faster',
    bpm: 'Quarter notes per minute',
    bpmTitle: 'Tempo in quarter notes per minute, also in 6/8 or 7/8',
    meterLabel: 'Time signature',
    custom: 'Other',
    numerator: 'Beats per bar',
    denominator: 'Note value',
    tapTitle: 'Tap the beat a few times to set the tempo',
    tap: 'Tap',
    options: 'Sound & accents',
    optionsLabel: 'Metronome sound and accents',
    accents: 'Accents',
    accentDot: (n: number, level: string) => `Beat ${n}: ${level} (click to change)`,
    levels: ['silent', 'soft', 'normal', 'accented'] as [string, string, string, string],
    accentHint: 'Click a beat: accented → normal → soft → silent',
    grouping: 'Grouping',
    mainOnly: 'Main beats only',
    mainOnlyHint: (grouping: string) => `clicks only at the start of each group (${grouping})`,
    subdivision: 'Subdivision (soft)',
    subdivisions: { 1: 'None', 2: 'Eighths', 3: 'Triplets', 4: 'Sixteenths' } as Record<1 | 2 | 3 | 4, string>,
    volume: 'Volume',
  },


  settings: {
    title: 'Settings',
    soundTitle: 'Guitar sound',
    soundIntro: 'On this device. Songs you open from now on sound like this; bass and drums stay as they are.',
    guitars: { 24: 'Nylon', 25: 'Acoustic (steel)', 26: 'Jazz', 27: 'Clean electric', 28: 'Muted', 29: 'Crunch', 30: 'Distorted', 31: 'Harmonics' } as Record<number, string>,
    more: 'More guitars (only when a tab uses them)',
    samples: 'Sound',
    samplesNew: 'Natural',
    samplesOld: 'Retro',
    samplesTitle: 'Natural: detailed guitar samples (GeneralUser GS). Retro: the small, simple soundfont, without settings.',
    volume: 'Volume',
    brightness: 'Brightness',
    release: 'Ring-out',
    dark: 'dark',
    bright: 'bright',
    short: 'short',
    long: 'long',
    db: (v: number) => `${v > 0 ? '+' : ''}${v} dB`,
    listen: '▶ Listen',
    stop: '■ Stop',
    reset: 'Reset',
    resetAll: 'Reset all guitars',
    changed: 'changed',
    timesTitle: 'Opening the folder',
    timesIntro: 'How long it took the last time on this device.',
    times: {
      ready: 'Until the app was there',
      access: 'Allowing access (with the browser’s question)',
      library: 'Reading library.json',
      scan: (files: number) => `Going through the folder (${files} file${s(files)})`,
      scanLater: (files: number) => `Going through the folder in the background (${files} file${s(files)})`,
      titles: (n: number) => `Reading titles (${n} tab${s(n)})`,
      running: 'running…',
    },
  },

  history: {
    title: 'History',
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    noPractice: 'No practice',
    noPracticeLower: 'no practice',
    streak: 'Current streak',
    days: (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`,
    thisWeek: 'This week',
    allTime: 'All time',
    sessions: (n: number) => `${n} ${n === 1 ? 'session' : 'sessions'}`,
    dashboard: 'Dashboard',
    overview: 'Overview',
    songs: 'Songs',
    timeRange: 'Time range',
    ranges: { '4w': '4 weeks', '3m': '3 months', '6m': '6 months', '12m': '12 months' },
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    today: 'Today',
    calendarLabel: (month: string) => `Practice minutes, ${month}`,
    legend: 'Legend',
    less: 'Less',
    more: 'More',
    legendNote: 'Minutes per day: 1–14 · 15–29 · 30–59 · 60+',
    perWeek: 'Minutes per week',
    perWeekSub: (avg: string, active: number, weeks: number) =>
      `avg ${avg} · practiced in ${active} of ${weeks} weeks · weeks start on Monday`,
    perSong: 'Time per song',
    yourLibrary: 'Your library',
    recentlyMastered: 'Recently mastered',
    noPracticeDay: 'No practice on this day.',
    col: { time: 'Time', song: 'Song', minutes: 'Minutes', maxTempo: 'Max tempo' },
    fileNotFound: 'File not found',
    // Songs tab
    noSongs: 'No songs to show for this period.',
    noSongsHint: 'Songs appear here once you practice them or set them to Learning.',
    songsOverTime: 'Songs over time',
    session: 'Session',
    min: 'Min',
    last: 'Last',
    peakLabel: (n: number) => `Minutes per week, peak ${n} min`,
    peak: 'peak',
    staleNote: (days: number) =>
      `Learning or needs refresh, but not practiced for more than ${days} days. Click a song to see its tempo and sections.`,
    inSessions: (time: string, n: number) => `${time} in ${n} ${n === 1 ? 'session' : 'sessions'}`,
    cleanUpTo: (n: number) => `Best clean: ${n}%`,
    playedUpTo: (n: number) => `Played back up to ${n}%`,
    sectionsAria: (m: number, l: number, n: number) => `${m} mastered, ${l} learning, ${n} new sections`,
    sectionsMastered: (m: number, of: number) => (
      <>
        <b>{m}</b> of {of} sections mastered
      </>
    ),
    practice: 'Practice ▶',
    sheetNoTempo: 'Sheet music: practice time only, no tempo.',
    cleanLegend: 'clean (you confirmed it)',
    playedLegend: 'played back',
    noSessions: (last: string | null) => `No sessions in this period${last ? ` (last on ${last})` : ''}.`,
    stale: 'Going stale',
  },
  charts: {
    weeklyLabel: 'Practice minutes per week',
    thisWeekPrefix: 'This week, ',
    noPractice: 'no practice',
    thisWeek: 'This week',
    noPracticePeriod: 'No practice in this period.',
    otherSongs: (n: number) => `${n} other ${n === 1 ? 'song' : 'songs'}`,
    noSongs: 'No songs yet.',
    since: (status: string, date: string) => `${status} since ${date}`,
    tick: (day: string, min: number, tempo: number) => `${day}: ${min} min${tempo ? `, up to ${tempo}%` : ''}`,
    tempoLabel: (best: number, target: number) =>
      `Tempo per session: played back and confirmed clean${best ? `, best clean ${best}%` : ''}, target ${target}%`,
    target: (n: number) => `target ${n}%`,
    playedDot: (day: string, n: number) => `${day}: played back up to ${n}%`,
    cleanDot: (day: string, n: number) => `${day}: clean at ${n}%`,
  },

  guide: {
    title: 'Guide',
    startTitle: 'Get going in 3 steps',
    steps: [
      {
        title: 'Open your folder',
        text: 'Pick the folder with your tabs, PDFs and photos. In Chrome or Edge, allow reading and writing.',
        note: 'Just looking first? “Try the demo” on the start page.',
      },
      { title: 'Set songs to “Learning”', text: 'In the library, mark what you are learning now. Keep the rest on your wishlist.' },
      {
        title: 'Press ▶ in Plan',
        text: (
          <>
            Plan suggests songs and opens each at its next section. Loop, slow down, and confirm what you play cleanly
            with <b>✓ Clean</b>.
          </>
        ),
      },
    ] as GuideStep[],
    groups: [
      {
        title: 'Setting up',
        questions: [
          [
            'Which files does the app show?',
            <>
              Guitar Pro files (<code>.gp3</code>, <code>.gp4</code>, <code>.gp5</code>, <code>.gpx</code>,{' '}
              <code>.gp</code>), PDFs and photos (<code>.jpg</code>, <code>.png</code>) from your folder and all its
              subfolders. Folder names become tags: <code>Classical/Tarrega/Lagrima.pdf</code> gets Classical and
              Tarrega (see the next question). A folder with only photos is one piece; its pages are the photos, sorted by file name.
            </>,
          ],
          [
            'How should I organise my folder?',
            <>
              Sort by what you want to filter by later: every folder name becomes a tag. A first level by style
              (Classical, Folk, Metal, Studies) and a second level by composer or band works well. Then “Classical” or
              “Tarrega” in the library filter shows exactly those pieces, and ✕ leaves them out. You can change tags later.
              <pre class="tree">{`Guitar/
├─ Classical/
│  ├─ Romance.gp5         → Classical
│  └─ Tarrega/
│     └─ Lagrima.pdf      → Classical, Tarrega
├─ Folk/
│  └─ Greensleeves.gp     → Folk
├─ Metal/
│  └─ Iron Gallop.gp      → Metal
├─ Studies/
│  └─ Carcassi No. 7/     ← only photos: one piece
│     ├─ 1.jpg
│     └─ 2.jpg
└─ library.json           ← written by the app`}</pre>
            </>,
          ],
          [
            'I renamed or moved a file. What now?',
            'Files are known by their path, so the old entry shows up as orphaned. At the bottom of the library you clean up orphaned entries and unused tags in one go.',
          ],
          [
            'Where is my practice data kept?',
            <>
              With Chrome or Edge in <code>library.json</code> in your folder. Firefox and other browsers can only read
              the folder: pick it again on every visit; your practice data stays in the browser. If you clear its site
              data, it is gone, so back it up now and then with “Download library.json” at the bottom of the library.
              Nothing leaves your computer.
            </>,
          ],
          [
            'What exactly is recorded?',
            <ul>
              <li>
                <b>Sessions</b>: playing time per piece while playback or the practice timer runs (start the timer by hand
                to count playing along without playback), saved from 1 minute.
              </li>
              <li>
                <b>Tempo</b>: the highest tempo played per session and the tempos you confirmed with ✓ Clean.
              </li>
              <li>
                <b>Plan</b>, <b>status</b> with the date of each change, <b>sections</b>, where you left off, and your
                notes and details.
              </li>
            </ul>,
          ],
          [
            'Can I practice on several computers or on my phone?',
            'Put your tab folder in a cloud folder (OneDrive, Dropbox, Nextcloud…); with Chrome or Edge library.json travels along. With Firefox, take it along via “Download library.json” and “Load library.json”. On a phone or tablet (Chrome on Android; iPhone and iPad from iOS 18.4 on) you open a folder on the device; it keeps its own practice data. On iPhone and iPad, add the app to the Home Screen first and use it from there: Safari may delete a website’s data after seven days without a visit.',
          ],
        ],
      },
      {
        title: 'Practising',
        questions: [
          [
            'How do I loop a passage?',
            <>
              Drag across bars, or click one bar and Shift-click another. <kbd>L</kbd> turns the loop on and off. With{' '}
              <b>▾</b> next to it you type in bars and set a rest between repetitions. The small button next to Play
              (<kbd>Esc</kbd>) goes back to the start of the loop.
            </>,
          ],
          [
            'How do I practice slower?',
            <>
              Tempo from 25 to 150 % with <kbd>+</kbd> and <kbd>−</kbd>, with metronome and count-in (<b>▾</b> next to
              the metronome: count-in, sound, accents, volume). The <b>tempo trainer</b> starts slow and speeds up after
              a set number of repetitions.
            </>,
          ],
          [
            'How do I split a song into sections?',
            'Save a loop as a section or take over the song’s markers. Click a section to loop it, Shift-click to chain several. Each section has its own status and best clean tempo.',
          ],
          [
            'When does a tempo count as done?',
            <>
              Only when you confirm it with <b>✓ Clean</b> (<kbd>C</kbd>; on a phone under ⋯ → Practice). Playback alone
              never counts as your best.
            </>,
          ],
          [
            'How do I see only tab or only notation?',
            <>
              <b>Notation + tab · Notation · Tab</b> next to the title (on a phone under ⋯ → Sound). With tab only, the
              rhythm stays visible as stems and beams under the fret numbers. The choice applies to all songs on this
              device.
            </>,
          ],
          [
            'Can I play with a capo or another guitar sound?',
            <>
              Under <b>Sound</b> next to the title (on a phone ⋯ → Sound): <b>Capo</b> sets how playback sounds, with or
              without a capo, whatever the tab says; <b>Guitar</b> plays the guitar tracks as acoustic, nylon, clean,
              crunch or distorted. The tab itself never changes.
            </>,
          ],
          [
            'How do I hide everything else?',
            <>
              The <b>focus mode</b> button at the bottom right of the score (<kbd>F</kbd>) shows only the notes and a
              small bar with play, tempo, sections and ✓ Clean. <b>− 100 % +</b> makes the notes smaller or larger, from
              70 to 175 %.
            </>,
          ],
          [
            'How do I practice from PDFs or photos?',
            'Two pages side by side like on a music stand, or one scrolling column. Turn pages with the arrow keys or Page up/down, which most foot pedals send. The metronome there knows meters like 6/8 or 7/8, accents and subdivisions.',
          ],
        ],
      },
      {
        title: 'Planning',
        questions: [
          [
            'What should I practice today?',
            'Plan builds today’s list from one of your routines (like playlists, say one for metal and one for the next gig) or from suggestions: songs you are learning or refreshing, the longest-neglected first. ▶ opens a piece at its next section. Give an item a time and the player reminds you when it is up.',
          ],
          [
            'How do I prepare a gig?',
            'Put the songs into a routine and choose “Prepare a gig…” in the plan. You set the date and judge every song once. Then the plan shows one song in focus at a time and one finished song to keep warm. A song is finished after two runs without a stop on two different days, confirmed by you. If time gets short, the app suggests songs for the reserve; for the last days you can plan a dress rehearsal with the whole set, or leave it out.',
          ],
          [
            'Where do I see my progress?',
            'In History: every minute in the calendar, and per song its status phases, sessions and tempo curve. The plan sometimes shows one observation, such as progress or a song you left alone. For that the app also notes on which days a song was open for two minutes or more; this never counts as practice time.',
          ],
        ],
      },
    ] as GuideGroup[],
    keysTitle: 'Keys',
    keys: [
      [['Space'], 'Play / pause'],
      [['Esc'], 'Back to the loop start'],
      [['L'], 'Loop on / off'],
      [['+', '−'], 'Tempo'],
      [['C'], '✓ Clean'],
      [['F'], 'Focus mode'],
      [['T'], 'Practice timer'],
      [['S'], 'Mute the music, metronome keeps going (tabs)'],
      [['M'], 'Metronome (sheet music)'],
      [['←', '→'], 'Turn pages (sheet music, foot pedal)'],
      [['?'], 'All keys'],
    ] as [string[], string][],
  },

  info: {
    tabs: { why: 'Why Riff ’n’ Griff', guide: 'Guide', imprint: 'Imprint', privacy: 'Privacy' },
    about: 'About Riff ’n’ Griff',
    supportTitle: 'Support Riff ’n’ Griff',
    supportText:
      'Riff ’n’ Griff is free and stays free: no ads, no account, no tracking. If it helps your practice, you can chip in for hosting and new features. Any amount helps, and so does a bug report or an idea on GitHub.',
    supportButton: 'Buy me a coffee on Ko-fi',
    features: 'Features',
    feature: 'Feature',
    previous: 'Previous',
    next: 'Next',
    slideOf: (i: number, n: number, title: string) => `${i} of ${n}: ${title}`,
    tour: [
      { shot: 'song-sections', label: 'Practice', title: 'Your own tabs, ready to practice', text: 'Loop any bars, slow down to 25 %, metronome and tempo trainer. Split a song into sections, each with the tempo you confirmed as clean.' },
      { shot: 'notation', label: 'Notation or tab', title: 'Read it your way', text: 'Notation and tab, only notation or only tab: one switch for all your songs.' },
      { shot: 'focus', label: 'Focus', title: 'Just you and the score', text: 'One key hides everything else. A slim bar keeps play, tempo, sections and ✓ Clean at hand.' },
      { shot: 'today', label: 'Plan', title: 'Always know what to practice', text: 'Your routines like playlists, one of them ready for today. Or a plan from the songs you are learning.' },
      { shot: 'analysis', label: 'Analysis', title: 'See yourself getting better', text: 'Every minute in the calendar, every song with its status and tempo over time.' },
      { shot: 'library', label: 'Library', title: 'Everything in one place', text: 'Tabs, PDFs and photos of sheet music, sorted by status and by tags from your folders.' },
      { shot: 'phones', only: 'computer', label: 'On your phone', title: 'Practice anywhere', text: 'The same app on your phone: plan, player and progress, laid out for one hand.' },
      { shot: 'computer', only: 'phone', label: 'On a computer', title: 'More room on a big screen', text: 'On a computer you see more bars, your sections beside the score and the whole history at a glance.' },
    ] as TourSlide[],
    pillars: [
      { icon: 'practice', title: 'Practice', lead: 'Every passage until it sits.', points: ['Loops, tempo from 25 %, metronome', 'Sections with a clean tempo', 'Notation or tab, focus mode'] },
      { icon: 'plan', title: 'Plan', lead: 'Know what is next today.', points: ['A status for every song', 'Routines like playlists', 'Calendar and progress'] },
      { icon: 'yours', title: 'Yours', lead: 'Your tabs, your computer.', points: ['No account, no upload', 'Works offline', 'Free, no ads'] },
    ] as WhyPillar[],
    /** Things a typical tab site doesn't have (✕), with an optional word on what it has instead; we have all (✓). */
    compare: [
      ['Your own tabs, PDFs, photos', 'their catalogue'],
      ['A status for every song', 'favourites'],
      ['Progress per section', ''],
      ['Raise the tempo step by step', 'a slider'],
      ['Practice history', ''],
      ['No account', ''],
    ] as [string, string][],
    yes: 'yes',
    no: 'no',
    ready: (
      <>
        <b>Ready?</b> Open your tab folder, set a few songs to “Learning”, and Plan sets up your practice.{' '}
        <a href="#/guide">Guide</a>
      </>
    ),
    whyTitle: 'Bring your own tabs. Riff ’n’ Griff keeps track of the learning.',
    whyLead:
      'Tab sites give you songs. What they don’t give you is an overview: which pieces you are working on, which parts already sit, how fast you can play them and when you last practiced. Riff ’n’ Griff brings no tabs of its own. It takes the tabs and sheet music you already have and puts your practice in order.',
    compareTitle: 'Compared with tab sites',
    typicalSite: 'Typical tab site',
    licenses: [
      'alphaTab: tab rendering and playback',
      'Sonivox soundfont',
      'GeneralUser GS soundfont: guitars and metronome',
      'Bravura music font',
      'PDF.js: sheet music PDFs, with its fonts and decoders',
      'Preact and Preact Signals',
      'idb-keyval',
      'Workbox: offline support',
      'Fonts: Young Serif, Figtree, Oswald, Barlow',
      'Font: Yellowtail',
    ],
    licenseParts: 'Apache-2.0; BSD, MIT, OFL for parts',
  },
};

export type Messages = typeof en;

/** A pillar on the Why page: icon (see WhyPillars), title, one line and a few short points. */
export type WhyPillar = { icon: 'practice' | 'plan' | 'yours'; title: string; lead: string; points: string[] };

/** One slide of the feature tour; `only` limits it to the tour on a phone or on a computer. */
export type TourSlide = { shot: string; label: string; title: string; text: string; only?: 'phone' | 'computer' };
/** A step of the guide's quick start. */
export type GuideStep = { title: string; text: Rich; note?: string };
/** A group of questions on the guide page: [question, answer]. */
export type GuideGroup = { title: string; questions: [string, Rich][] };
/** Rich text: a message that is markup rather than a plain string. */
export type Rich = ComponentChildren;
