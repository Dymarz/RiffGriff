// Deutsche Texte. Gleiche Schlüssel wie en.tsx (tsc prüft das). Anrede: du.
import type { Messages } from './en';

const n1 = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const de: Messages = {
  nav: { today: 'Plan', library: 'Bibliothek', history: 'Verlauf' },
  duration: {
    min: (n) => `${n} Min.`,
    hours: (h, m) => (m ? `${h} Std. ${m} Min.` : `${h} Std.`),
  },
  top: {
    rescan: 'Ordner neu einlesen',
    save: { saved: 'Gespeichert', pending: 'Ungespeichert', saving: 'Speichert…', error: 'Speichern fehlgeschlagen – erneut' },
    saveTitle: 'library.json jetzt speichern',
    saveTitleBrowser: 'Deine Daten sind in diesem Browser gespeichert. Sichere sie in der Bibliothek: „library.json herunterladen“.',
    support: 'Riff ’n’ Griff auf Ko-fi unterstützen',
    help: 'Anleitung, Impressum und Datenschutz',
    theme: 'Design',
    language: 'Sprache',
    switchFolder: 'Anderen Ordner öffnen',
    more: 'Mehr',
    menu: 'Hilfe, Sprache, Design und Ordner',
    close: 'Schließen',
    helpShort: 'Anleitung & Hilfe',
    supportShort: 'Auf Ko-fi unterstützen',
    folder: 'Ordner',
    settings: 'Einstellungen',
    supportLink: 'Unterstützen',
    allSettings: 'Alle Einstellungen',
  },

  status: { wishlist: 'Merkliste', learning: 'In Arbeit', mastered: 'Sitzt', refresh: 'Auffrischen' },
  statusLabel: 'Status',
  sectionStatus: { new: 'Neu', learning: 'In Arbeit', mastered: 'Sitzt' },
  mood: { tough: 'Zäh', ok: 'Okay', good: 'Lief super' },
  fileKind: { tab: 'Guitar Pro', sheet: 'PDF & Fotos' },
  photosLabel: 'FOTOS',
  learningLimit: (n) =>
    `Du hast schon ${n} Songs in Arbeit. Weniger auf einmal klappt meist besser, gesperrt wird aber nichts.`,

  time: {
    never: 'nie',
    today: 'heute',
    yesterday: 'gestern',
    daysAgo: (n) => `vor ${n} Tagen`,
    daysShort: (n) => `${n} T`,
  },
  loop: {
    bar: (n) => `Takt ${n}`,
    bars: (a, b) => `Takte ${a}–${b}`,
    wholeSong: 'Ganzer Song',
  },

  store: {
    saveFailed: (msg) => `Speichern fehlgeschlagen: ${msg}`,
    newer: 'library.json wurde von einer neueren Version von Riff ’n’ Griff gespeichert und nicht angefasst. Lade die Seite neu (Strg+Umschalt+R), um die neueste Version zu bekommen.',
    notLibrary: (file, msg) => `„${file}“ ist keine library.json (${msg}). Es wurde nichts geändert.`,
    mostlyOrphaned: (missing, total, folder) =>
      `${missing} von ${total} Einträgen haben keine Datei in „${folder}“. Ist das der richtige Ordner? Lösch die verwaisten Einträge nicht, bevor du das geprüft hast.`,
    closeUnsaved: 'Die letzten Änderungen konnten nicht gespeichert werden. Ordner trotzdem schließen und sie verlieren?',
    damaged: (file, msg) => `${file} ist beschädigt und wurde nicht angefasst (${msg}). Bitte repariere oder benenne die Datei um.`,
    found: (n) => `${n} ${n1(n, 'neue Datei', 'neue Dateien')} gefunden`,
    noNew: 'Keine neuen Dateien',
    scanFailed: (msg) => `Der Ordner konnte nicht auf neue Dateien geprüft werden: ${msg}`,
    otherFolder: (open, picked) => `Das war „${picked}“, geöffnet ist aber „${open}“. Wähle „${open}“, um nach neuen Dateien zu suchen.`,
  },
  player: {
    track: (n) => `Spur ${n}`,
    unsupported: 'Dateiformat wird nicht unterstützt',
    drums: 'Schlagzeug',
    guitar: 'Gitarre',
    bass: 'Bass',
    nString: (n, instrument) => `${n}-saitige ${instrument === 'Bass' ? 'Bassgitarre' : instrument}`,
    nStrings: (n) => `${n} Saiten`,
  },

  resume: {
    title: 'Weiter, wo du warst',
    where: (page) => `Du warst in: ${page}`,
    textReopen: (name) => (
      <>
        Dein Browser fragt noch einmal nach dem Zugriff auf <strong>„{name}“</strong>.
      </>
    ),
    textPick: (name) => (
      <>
        Dieser Browser kann <strong>„{name}“</strong> erst lesen, wenn du den Ordner noch einmal wählst. Danach bist du wieder
        auf dieser Seite.
      </>
    ),
    toStart: 'Zur Startseite',
  },
  start: {
    whyTile: 'Was die App kann, mit Tour',
    guideTile: 'Ordner einrichten und loslegen',
    backToStart: 'Start',
    tagline: 'Deine eigenen Tabs und Noten, mit einem klaren Plan zum Lernen.',
    accessDenied: 'Der Zugriff auf den Ordner wurde nicht erlaubt.',
    unsupportedTitle: 'Dieser Browser kann keinen Ordner öffnen',
    unsupportedText:
      'Riff ’n’ Griff arbeitet mit einem Ordner deiner Tabs. Am Computer können ihn Chrome, Edge, Firefox und Safari öffnen, auf dem Handy Chrome für Android. Dieser Browser kann es nicht.',
    unsupportedOpen: (host) => (
      <>
        Schau dich gern um und öffne dann <strong>{host}</strong> am Computer oder in Chrome auf Android.
      </>
    ),
    copyLink: 'Link kopieren',
    copied: 'Link kopiert',
    openNamed: (name) => `„${name}“ öffnen`,
    chooseAgain: (name) => `„${name}“ erneut wählen`,
    chooseAnother: 'Anderen Ordner wählen',
    choose: 'Tab-Ordner wählen',
    hint: (
      <>
        Wähle den Ordner mit deinen Guitar-Pro-Dateien, PDFs und Fotos von Noten; Unterordner gehören dazu. Riff ’n’
        Griff speichert Tags, Status und dein Übungsprotokoll in einer <code>library.json</code> in diesem Ordner.
      </>
    ),
    hintBrowser: (
      <>
        Wähle den Ordner mit deinen Guitar-Pro-Dateien, PDFs und Fotos von Noten; Unterordner gehören dazu. Dieser
        Browser kann den Ordner nur lesen, deshalb speichert Riff ’n’ Griff Tags, Status und dein Übungsprotokoll im
        Browser. Wähle den Ordner bei jedem Besuch neu; sichere deine Daten in der Bibliothek mit „library.json
        herunterladen“.
      </>
    ),
    uploadNote:
      'Dein Browser fragt, ob du die Dateien „hochladen“ willst. Nichts verlässt deinen Computer: Riff ’n’ Griff liest sie direkt hier.',
    howTo: 'So richtest du ihn ein',
    reading: 'Ordner wird geöffnet …',
    sideLabel: 'Ordner öffnen',
    collapse: 'Einklappen',
    collapsePanel: 'Seitenleiste einklappen',
    showPanel: 'Seitenleiste zeigen',
    openFolder: 'Ordner öffnen',
  },

  video: {
    watch: 'Das Video ansehen (1 Minute, Englisch)',
    cardTitle: 'Video: die App in 1 Minute',
    cardSub: 'Mitspielen, schneller werden, planen. Mit Ton, auf Englisch.',
    label: 'Riff ’n’ Griff in einer Minute (Video)',
    close: 'Video schließen',
    editorTitle: 'Neu: der Tab-Editor',
    editorSub: 'Korrigieren, schreiben, spielen. 1:10 auf YouTube, Englisch ↗',
  },
  demo: {
    tryIt: 'Demo ausprobieren',
    tryHint: 'Beispielsongs und ein ausgedachter Übungsverlauf, ohne Einrichtung. Was du änderst, bleibt in diesem Browser.',
    loading: 'Demo wird geladen…',
    loadFailed: 'Die Demo konnte nicht geladen werden. Prüf deine Verbindung und versuch es noch einmal.',
    bar: (
      <>
        <strong>Demo</strong> mit Beispieldaten: Die Songs sind gemeinfrei oder für Riff ’n’ Griff geschrieben, der
        Übungsverlauf ist ausgedacht. Was du änderst, bleibt in diesem Browser.
      </>
    ),
    barShort: (
      <>
        <strong>Demo</strong> mit Beispieldaten und ausgedachtem Verlauf.
      </>
    ),
    restart: 'Neu anfangen',
    restartTitle: 'Deine Änderungen verwerfen und mit den Beispieldaten neu anfangen',
    restartConfirm: 'Die Demo neu anfangen? Alles, was du in der Demo geändert oder geübt hast, geht verloren.',
    ownFolder: 'Eigenen Ordner öffnen',
  },

  library: {
    edit: 'Bearbeiten',
    filter: 'Filter',
    filterTitle: 'Filtern und sortieren',
    removeFilter: 'Diesen Filter entfernen',
    showSongs: (n) => `${n} ${n === 1 ? 'Song' : 'Songs'} zeigen`,
    all: 'Alle',
    fileType: 'Dateityp',
    search: 'Titel, Interpret, Tag suchen…',
    allStatuses: 'Alle Status',
    tagFilter: 'Tags',
    tagFilterTitle: 'Nach Tags filtern: ✓ zeigt nur Songs mit dem Tag, ✕ blendet sie aus',
    findTag: 'Tag suchen…',
    onlyWith: (tag) => `Nur Songs mit „${tag}“`,
    hideWith: (tag) => `Songs mit „${tag}“ ausblenden`,
    noTags: 'Keine Tags',
    clearTags: 'Zurücksetzen',
    manageTags: 'Tags verwalten…',
    removeFromFilter: (tag) => `Nicht mehr nach „${tag}“ filtern`,
    tagModeAll: 'alle von',
    tagModeAny: 'eines von',
    tagModeTitle: 'Songs brauchen alle diese Tags oder mindestens einen davon. Klicken zum Umschalten.',
    not: 'nicht',
    showAgain: (tag) => `Songs mit „${tag}“ wieder zeigen`,
    readingTitles: (done, total) => `Titel lesen ${done}/${total} …`,
    count: (a, b) => `${a} von ${b}`,
    scanning: 'Suche neue Dateien …',
    rescan: '↻ Neu einlesen',
    rescanTitle: 'Ordner nach neuen Dateien durchsuchen',
    rescanTitleBrowser: 'Wähle den Ordner erneut, um neue Dateien zu finden',
    empty: 'In diesem Ordner sind noch keine Guitar-Pro-Dateien, PDFs oder Fotos von Noten.',
    emptyHint: 'Lege Guitar-Pro-Dateien (.gp3/.gp4/.gp5/.gpx/.gp), PDFs oder Fotos von Noten (.jpg/.png) hinein und klicke auf „Neu einlesen“.',
    col: { title: 'Titel', artist: 'Interpret', tags: 'Tags', status: 'Status', sections: 'Abschnitte', last: 'Zuletzt geübt', minutes: 'Minuten' },
    tagTitle: 'Klick: nur Songs mit diesem Tag zeigen · Alt+Klick: sie ausblenden',
    editDetails: (title) => `Details von „${title}“ bearbeiten`,
    clearFilters: 'Filter aufheben',
    sortBy: 'Sortieren nach',
    sortOption: (col) => `Sortiert: ${col}`,
    detailsLabel: 'Details',
    photos: (n) => `${n} ${n1(n, 'Foto', 'Fotos')}`,
    sectionsMastered: (a, b) => `${a}/${b} sitzen`,
    close: 'Schließen',
    openPractice: 'Öffnen und üben ▶',
    title: 'Titel',
    artist: 'Interpret',
    tags: 'Tags',
    commaSeparated: '(mit Komma getrennt)',
    source: 'Quelle',
    sourcePlaceholder: 'z. B. eigene Transkription, URL, Buch',
    notes: 'Notizen',
    file: 'Datei:',
    added: 'Hinzugefügt:',
    orphans: (n) => `${n} ${n1(n, 'verwaister Eintrag', 'verwaiste Einträge')} (Datei nicht gefunden)`,
    orphansText:
      'Diese Einträge in library.json gehören zu Dateien, die verschoben, umbenannt oder gelöscht wurden. Löschst du sie, bleibt die Übungszeit im Verlauf erhalten.',
    selectAll: 'Alle auswählen',
    wrongFolderHint: (folder) =>
      `Die meisten Einträge haben keine Datei in „${folder}“. Ist es der falsche Ordner (oder in Firefox ein anderer Ordner mit gleichem Namen), gehören diese Einträge zum richtigen: Lösch sie nicht.`,
    confirmWrongFolder: (folder) =>
      `Die meisten Einträge haben keine Datei in „${folder}“. Vielleicht ist das der falsche Ordner. Trotzdem löschen?`,
    deleteSelected: (n) => `Ausgewählte löschen (${n})`,
    confirmDeleteMany: (n) => `${n} Einträge löschen? Ihre Übungszeit bleibt im Verlauf.`,
    tagManager: (n, unused) => `Tags verwalten (${n}${unused ? `, ${unused} ungenutzt` : ''})`,
    tagManagerText:
      'Entfernt Tags aus allen Einträgen. „Ungenutzte“ Tags hängen nur noch an verwaisten Einträgen (unten); wenn du diese löschst, verschwinden sie ebenfalls.',
    selectUnused: (n) => `Ungenutzte auswählen (${n})`,
    unused: 'ungenutzt',
    songCount: (n) => `${n} ${n1(n, 'Song', 'Songs')}`,
    removeTags: (n) => `Ausgewählte entfernen (${n})`,
    confirmRemoveTags: (n) => `${n} ${n1(n, 'Tag', 'Tags')} aus allen Einträgen entfernen?`,
    dataFolder: 'Deine Tags, Status und dein Übungsprotokoll stehen in der library.json in deinem Ordner.',
    dataBrowser:
      'Dieser Browser kann nicht in deinen Ordner schreiben, deshalb sind Tags, Status und Übungsprotokoll im Browser gespeichert (deine Tabs bleiben auf der Festplatte). Löschst du die Website-Daten des Browsers, von Hand oder automatisch beim Schließen, sind sie weg: Lade ab und zu die library.json als Sicherung herunter. Mit „library.json einlesen“ holst du sie zurück oder übernimmst Daten von einem anderen Computer.',
    download: '⤓ library.json herunterladen',
    load: 'library.json einlesen…',
    confirmLoad: (name, next, cur, browser) =>
      `„${name}“ einlesen (${next.songs} ${n1(next.songs, 'Eintrag', 'Einträge')}, ${next.sessions} ${n1(next.sessions, 'Übungseinheit', 'Übungseinheiten')})?\n\nDas ersetzt alle Tags, Status und das Übungsprotokoll, die du jetzt hast (${cur.songs} ${n1(cur.songs, 'Eintrag', 'Einträge')}, ${cur.sessions} ${n1(cur.sessions, 'Übungseinheit', 'Übungseinheiten')}). ${browser ? 'Eine Kopie der jetzigen Daten bleibt im Browser.' : 'Eine Kopie der jetzigen Daten bleibt als library.backup.json in deinem Ordner.'}`,
    loaded: 'library.json eingelesen',
    confirmDelete: (p) => `„${p}“ löschen? Die Übungszeit bleibt im Verlauf.`,
    type: {
      photoFolder: 'Noten (Ordner mit Fotos)',
      photo: 'Noten (Foto)',
      pdf: 'Noten (PDF)',
      tab: 'Guitar-Pro-Tab',
    },
  },

  today: {
    planMenu: 'Plan-Optionen',
    fromRoutine: 'Plan aus meiner Routine',
    active: 'aktiv',
    removeShort: 'Aus dem Plan nehmen',
    changeGoal: 'Tagesziel ändern',
    title: 'Plan',
    ringLabel: (v, goal) => `${v} von ${goal} Minuten heute`,
    minToday: 'Min. heute',
    dailyGoal: 'Tagesziel',
    toGo: (n) => `noch ${n} Min.`,
    reachedToday: 'Für heute geschafft',
    reachedDays: (n) => `Diese Woche an ${n} ${n1(n, 'Tag', 'Tagen')} erreicht`,
    goal: 'Ziel',
    min: (n) => `${n} Min.`,
    thisWeek: 'Diese Woche',
    weekSummary: (done, total) => `${done} von ${total} erreicht`,
    done: 'Fertig',
    edit: 'Bearbeiten',
    addGoal: '+ Ziel',
    weekEmpty: 'Wochenziele, z. B. „Klassik: 2 Songs“ oder „1 Solo“. Sie zählen von selbst, oder du hakst sie ab.',
    untick: (g) => `${g} nicht mehr abhaken`,
    tick: (g) => `${g} abhaken`,
    removeGoal: (g) => `Ziel ${g} entfernen`,
    kindLabel: 'Art des Ziels',
    kind: { songs: 'Geübte Songs (ab 5 Min.)', sections: 'Abschnitte mit ✓ Sauber bestätigt', manual: 'Ich hake selbst ab' },
    onlyTag: 'Nur Songs mit Tag',
    anyTag: 'Alle Songs',
    matchPlaceholder: 'Name enthält, z. B. Solo',
    matchLabel: 'Abschnittsname enthält',
    howMany: 'Wie viele',
    nameOptional: 'Name (optional)',
    addGoalButton: 'Ziel hinzufügen',
    howItWent: 'Wie es lief',
    change: 'Ändern',
    rateToday: 'Heute bewerten',
    moodHint: 'Deine Bewertung jedes Übungstags.',
    goalReached: (n) => `${n} Minuten heute, Ziel erreicht`,
    howDidTodayGo: 'Wie lief es heute?',
    howDidItGo: 'Wie lief es?',
    notePlaceholder: 'Eine Zeile für später, z. B. „Strophe endlich sauber bei 85 %“',
    note: 'Notiz',
    skip: 'Überspringen',
    save: 'Speichern',
    myRoutine: 'Meine Routine',
    planToday: 'Plan für heute',
    routineHint: 'Jeder Tag startet mit dieser Liste.',
    planSource: 'Woher der Plan kommt',
    routineTitle: 'Heute mit deiner Routine starten',
    suggest: 'Vorschlagen',
    suggestTitle: 'Ein neuer Plan aus den Songs, die du lernst oder auffrischst',
    routineEmpty: 'Deine Routine ist leer. Füge die Stücke und Übungen hinzu, die du jeden Tag spielen willst.',
    nothingPlanned: 'Noch nichts geplant.',
    firstSteps: (
      <>
        Für Vorschläge setz in der <a href="#/library">Bibliothek</a> ein paar Songs auf „In Arbeit“ und klick dann auf
        „Vorschlagen“. Oder stell einmal <b>deine Routine</b> zusammen und starte jeden Tag damit.
      </>
    ),
    noFiles:
      'In diesem Ordner gibt es keine Guitar-Pro-Dateien, PDFs oder Fotos von Noten (auch nicht in Unterordnern). Wähle oben rechts über den Ordner-Knopf einen anderen Ordner.',
    undo: 'Rückgängig',
    removed: (name) => `„${name}“ entfernt`,
    replacedByRoutine: 'Der eigene Plan für heute wurde durch deine Routine ersetzt.',
    replacedBySuggest: 'Der Plan für heute wurde durch Vorschläge ersetzt.',
    nothingToSuggest: 'Nichts vorzuschlagen: Setz zuerst in der Bibliothek Songs auf „In Arbeit“ oder „Auffrischen“.',
    nothingHint: (
      <>
        Lass dir einen Plan aus den Songs vorschlagen, die du gerade lernst, oder stell einmal <b>deine Routine</b> zusammen
        und starte jeden Tag damit.
      </>
    ),
    addItem: '+ Stück oder Übung hinzufügen',
    fillUp: '↻ Mit Vorschlägen auffüllen',
    fillUpTitle: 'Songs hinzufügen, die du lernst oder auffrischst, bis das Tagesziel erreicht ist',
    confirmRoutine: 'Die heutige Liste ab jetzt als deine Routine verwenden?',
    saveRoutine: 'Als Routine speichern',
    editRoutine: 'Routine bearbeiten',
    timeHint: 'Gib einem Eintrag eine Zeit, dann erinnert dich der Player sanft, wenn sie um ist.',
    moveUp: 'Nach oben',
    moveDown: 'Nach unten',
    markUndone: 'Als nicht erledigt markieren',
    markDone: 'Als erledigt markieren',
    suggested: 'vorgeschlagen',
    fileMissing: 'Datei nicht im Ordner gefunden',
    targetTitle: 'Richtzeit: ein Hinweis im Player, wenn sie um ist',
    targetTime: 'Richtzeit',
    addTime: '+ Zeit',
    again: 'Nochmal',
    practice: 'Üben ▶',
    remove: (name) => `${name} entfernen`,
    piece: 'Stück',
    section: 'Abschnitt',
    wholePiece: 'Ganzes Stück',
    notePlaceholderItem: 'Notiz, z. B. Aufwärmen',
    noTime: 'Keine Zeit',
    add: 'Hinzufügen',
    close: 'Schließen',
  },
  plan: {
    fileNotFound: 'Datei nicht gefunden',
    bar: (n) => `Takt ${n}`,
    bars: (a, b) => `Takte ${a}–${b}`,
    clean: (n) => `sauber ${n}%`,
    played: (n) => `abgespielt ${n}%`,
    section: (name) => `Abschnitt ${name}`,
    sheetPage: (n) => `Noten · Seite ${n}`,
    sheetStart: 'Noten · von vorn',
    leftOff: 'Wo du aufgehört hast',
    needsRefresh: 'Auffrischen',
    notPracticedFor: (n) => `Auffrischen · seit ${n} Tagen nicht geübt`,
    howManual: 'du hakst selbst ab',
    howSongs: (tag, min) => `zählt von selbst: Songs${tag ? ` mit Tag ${tag}` : ''}, ab ${min} Min. diese Woche`,
    howSections: (match, tag) =>
      `zählt von selbst: ${match ? `Abschnitte namens „${match}“` : 'Abschnitte'}${tag ? ` in ${tag}-Songs` : ''}, diese Woche mit ✓ Sauber bestätigt`,
    labelSongs: (n) => `${n} ${n1(n, 'Song', 'Songs')}`,
    labelSections: (n, match) => (match ? `${n}× ${match}` : `${n} ${n1(n, 'Abschnitt', 'Abschnitte')}`),
    labelManual: (n) => `${n}× Übungsziel`,
  },
  nudge: {
    on: (min, title) => (
      <>
        ◷ <b>{min} Min.</b> an {title}.
      </>
    ),
    next: (title) => (
      <>
        Als Nächstes: <b>{title}</b>
      </>
    ),
    last: 'Das war der letzte Eintrag im heutigen Plan.',
    nextButton: 'Weiter ▶',
    doneButton: 'Fertig ✓',
    stay: 'Noch etwas bleiben',
  },

  clickKit: {
    sound: 'Klang (zum Anhören klicken)',
    kits: { hihat: 'Hi-Hat', woodblock: 'Holzblock', claves: 'Claves', sidestick: 'Sidestick', metronome: 'Metronom' },
    shared: 'Gilt für beide Metronome auf diesem Gerät.',
    sharedShort: '(beide Metronome, dieses Gerät)',
    build: 'Eigenes Metronom bauen…',
    ownHint: 'Eigenes Metronom: Klänge, Zwischenschläge und Betonung kommen aus seinem Raster.',
    title: 'Metronom',
    ownIntro: 'Mit „+ Neu“ baust du dir ein eigenes Metronom aus Schlagzeugklängen: Zeilen sind Klänge, Spalten die Stellen im Takt, mehrere Klänge gleichzeitig.',
    newKit: '+ Neu',
    newName: (n: number) => `Mein Metronom ${n}`,
    limit: (n: number) => `Bis zu ${n} eigene Metronome.`,
    name: 'Name',
    delete: 'Metronom löschen',
    deleteConfirm: 'Ja, löschen',
    cancel: 'Abbrechen',
    play: 'Abspielen',
    stop: 'Stopp',
    tempo: 'Tempo zum Probehören',
    slower: 'Langsamer',
    faster: 'Schneller',
    meter: 'Taktart',
    saved: 'Eigenes Raster gespeichert',
    noteValue: 'Notenwert',
    noteValues: { 1: 'Viertel (nur Schläge)', 2: 'Achtel', 3: 'Triolen', 4: 'Sechzehntel' },
    addSound: 'Klang hinzufügen',
    addShort: 'Klang',
    removeRow: (drum: string) => `${drum} entfernen`,
    cell: (drum: string, beat: number, step: number, steps: number) => (step === 0 ? `${drum}, Schlag ${beat}` : `${drum}, Schlag ${beat}, Stelle ${step + 1} von ${steps}`),
    accentNote: 'Die Eins klingt am lautesten, Schläge lauter als die Stellen dazwischen.',
    derived: (meter: string) => `Für ${meter} gibt es noch kein eigenes Raster: Das ist dein zuletzt geändertes Raster, übertragen (sein erster Schlag auf der Eins, sein zweiter auf den anderen). Sobald du etwas änderst, wird es gespeichert.`,
    resetMeter: 'Dieses Raster entfernen',
    drums: {
      kick: 'Bassdrum', snare: 'Snare', sidestick: 'Sidestick', clap: 'Clap', hihat: 'Hi-Hat', pedalhat: 'Pedal-Hi-Hat', sticks: 'Sticks', claves: 'Claves',
      woodhi: 'Holzblock hoch', woodlo: 'Holzblock tief', click: 'Metronom-Klick', bell: 'Metronom-Glocke', cowbell: 'Cowbell', tambourine: 'Tamburin', shaker: 'Shaker',
    },
  },
  tabClick: {
    options: 'Metronom-Klang',
    accents: 'Akzente',
    accentModes: { none: 'Keine', bar: 'Taktanfang', beats: 'Hauptschläge' },
    accentHint: 'Taktanfang: der erste Schlag höher und lauter. Hauptschläge: bei 6/8 oder 7/8 auch der Anfang jeder Gruppe.',
    volume: 'Lautstärke',
    note: 'Die Taktart kommt aus dem Tab. Das Einzählen behält seinen eigenen Klick.',
  },
  newPiece: {
    button: '+ Neu',
    buttonTitle: 'Ein neues Stück von Grund auf anlegen und im Editor schreiben',
    title: 'Titel',
    untitled: 'Neues Stück',
    instrument: 'Instrument',
    instruments: { guitar: 'Gitarre', bass: 'Bass' },
    last: (what) => `Zuletzt: ${what}`,
    lastTitle: 'Die Einstellungen deines letzten neuen Stücks',
    folder: 'Ordner',
    topFolder: '(Hauptordner)',
    summary: (file, meter, tempo, bars) => (
      <>
        Legt <strong>{file}</strong> an: {meter}, Tempo {tempo}, {bars} leere Takte. Alles andere stellst du im Editor ein.
      </>
    ),
    readOnly: 'Diesen Ordner kann die App nur lesen: Speichern im Editor lädt die Datei herunter. Leg sie dann in deinen Ordner.',
    create: 'Anlegen und bearbeiten',
    error: (msg) => `Die Datei ließ sich nicht anlegen: ${msg}`,
    section: 'Stück',
    sectionTitle: 'Titel, Instrument, Stimmung, Tonart, Taktart und Tempo des Stücks',
    artist: 'Interpret',
    optional: 'optional',
    tuning: 'Stimmung',
    tunings: {
      standard: 'Standard', dropD: 'Drop D', halfDown: 'Halbton tiefer', dadgad: 'DADGAD', openG: 'Open G',
      bass4: 'Standard', bassDropD: 'Drop D', bass5: '5 Saiten',
    },
    ownTuning: 'Eigene',
    capo: 'Kapo',
    noCapo: 'kein',
    key: 'Tonart',
    keyName: (k) => `${['Ces', 'Ges', 'Des', 'As', 'Es', 'B', 'F', 'C', 'G', 'D', 'A', 'E', 'H', 'Fis', 'Cis'][k + 7]}-Dur / ${['as', 'es', 'b', 'f', 'c', 'g', 'd', 'a', 'e', 'h', 'fis', 'cis', 'gis', 'dis', 'ais'][k + 7]}-Moll`,
    meter: 'Taktart',
    tempo: 'Tempo',
    fromStart: 'Gilt ab Takt 1 bis zum ersten Wechsel im Stück.',
    lost: (n) => `${n} ${n1(n, 'Note passt', 'Noten passen')} dann nicht mehr – nichts geändert.`,
    hint: 'Ein leeres Stück. N oder „✎ Noten eingeben“, dann A–H tippen oder ins Notensystem klicken. Neue Takte kommen beim Schreiben dazu.',
  },
  editor: {
    edit: 'Bearbeiten',
    editTitle: 'Die Noten dieser Datei bearbeiten',
    back: '← Song',
    backTitle: 'Zurück zum Song',
    bar: (n, total) => `Takt ${n} von ${total}`,
    track: 'Spur',
    view: 'Zeigen',
    durations: ['Ganze', 'Halbe', 'Viertel', 'Achtel', '16tel'],
    durationShort: ['1/1', '1/2', '1/4', '1/8', '1/16'],
    durationTitle: (name, key) => `${name} (${key})`,
    dot: 'Punkt',
    dotTitle: 'Punktiert (.)',
    tuplet: 'Triole',
    tupletTitle: 'Ausgewählte Noten zur Triole machen oder wieder normal (T). Mit Shift ← → vorher genau die Noten markieren.',
    tupletInputTitle: 'Triolen eingeben: die nächsten Noten kommen in Triolen-Pausen (T)',
    tuplets: {
      label: 'N-tole',
      labelTitle: 'Noten in anderem Verhältnis: 3 in der Zeit von 2, 5–7 in der Zeit von 4',
      title: (n) => (n === 3 ? 'Triole: 3 in der Zeit von 2' : `${n === 5 ? 'Quintole' : n === 6 ? 'Sextole' : 'Septole'}: ${n} in der Zeit von 4`),
      plainTitle: 'Wieder normal',
      marked: (n) => `${n} Noten markiert · Esc`,
    },
    arcs: {
      label: 'Bogen',
      tie: 'Haltebogen',
      tieTitle: 'Diese Note mit demselben Ton in der nächsten Zählzeit verbinden, auch über den Taktstrich (L). Nochmal: lösen.',
      slur: 'Bindebogen',
      slurTitle: 'Bindebogen über die markierten Noten, sonst von dieser Note zur nächsten (Shift+L). Nochmal: entfernen. Auf einer Saite wird daraus Hammer-on (H) oder Pull-off (P).',
      tieNeedsNote: 'Wähl eine Note für den Haltebogen aus.',
      cantTie: 'Geht nicht: Es gibt keine nächste Zählzeit, oder die Note passt dort nicht hin.',
      cantSlur: 'Ein Bindebogen braucht an beiden Enden Noten: markier sie mit Shift ← →.',
    },
    input: 'Noten eingeben',
    inputTitle: 'Noten eingeben (N): A–H tippen oder ins Notensystem klicken schreibt neue Noten; Esc beendet',
    inputHint: (length, voice) => `Noten eingeben · ${length} · Stimme ${voice} · A–H tippen oder ins Notensystem klicken (Esc: fertig)`,
    length: 'Länge der ausgewählten Note',
    inputLength: 'Länge neuer Noten',
    up: 'Eine Stufe höher in der Tonart (↑)',
    down: 'Eine Stufe tiefer in der Tonart (↓)',
    sharp: 'Einen Halbton höher (Shift ↑)',
    flat: 'Einen Halbton tiefer (Shift ↓)',
    insert: '+ Pause',
    insertTitle: 'Dahinter eine Pause einfügen (Einfg)',
    delete: 'Löschen',
    deleteTitle: 'Note löschen; bei einer Pause: Pause entfernen (Entf)',
    undo: 'Rückgängig',
    undoTitle: 'Rückgängig (Strg+Z)',
    redo: 'Wiederholen',
    redoTitle: 'Wiederholen (Strg+Y)',
    save: 'Speichern',
    saveTitle: 'In den Ordner speichern (Strg+S). Beim ersten Speichern bleibt das Original in .riffgriff/originals.',
    saveAsTitle: (name) => `Als ${name} neben dem Original speichern (Strg+S): Der Editor schreibt Guitar Pro 7 (.gp)`,
    download: '.gp herunterladen',
    downloadTitle: 'Dieser Browser kann den Ordner nur lesen: die bearbeitete Datei herunterladen (Strg+S)',
    saving: 'Speichert…',
    saved: (name) => `Gespeichert: ${name}`,
    savedAs: (name) => `Als ${name} gespeichert; das Original bleibt unverändert`,
    downloaded: (name) => `${name} heruntergeladen`,
    saveError: (msg) => `Speichern ging nicht: ${msg}`,
    unsaved: 'Noch nicht gespeichert',
    leaveConfirm: 'Editor verlassen? Deine Änderungen sind noch nicht gespeichert.',
    selected: 'Ausgewählt',
    noSelection: 'Klick eine Note oder Pause an.',
    rest: 'Pause',
    noteName: (name) => (name === 'B' ? 'H' : name === 'B♭' ? 'B' : name),
    voice: (n) => `Stimme ${n}`,
    removeNote: 'Diese Note entfernen',
    voiceGroup: 'Stimme',
    voiceShort: (n) => `Stimme ${n}`,
    voiceTitle: (n) => `In Stimme ${n} schreiben (V wechselt): Noten mit eigener Länge zur selben Zeit, z. B. ein Bass unter Achteln`,
    toVoiceTitle: 'Diese Note in die andere Stimme verschieben, dort bekommt sie eine eigene Länge (Shift+V)',
    voiceBusy: (n) => `In Stimme ${n} klingt dort schon eine Note (oder es ist kein Platz).`,
    noRoom: 'Dafür ist im Takt kein Platz: erst die Noten danach kürzen oder entfernen.',
    stringsLabel: 'Saite · Bund',
    strings: 'Saite',
    stringShort: (string, fret) => `${string} · ${fret}`,
    stringTitle: (string, fret) => `Auf Saite ${string}, Bund ${fret} spielen (S: nächste Saite)`,
    addNote: 'Note',
    addNoteTitle: 'Eine Note zu diesem Akkord hinzufügen: dann ihren Buchstaben A–H tippen (oder gleich Shift + Buchstabe)',
    addNoteHint: 'Shift A–H · Strg ↑ ↓ Oktave',
    addNoteNow: 'Buchstaben A–H tippen (Esc: abbrechen)',
    hints: 'Takte',
    allGood: 'Alle Takte gehen auf.',
    barProblem: (bar, voice, got, expected) => `Takt ${bar}, Stimme ${voice}: ${got} statt ${expected} Schläge`,
    jump: 'Hin',
    keys: 'Tasten',
    keyList: [
      ['← →', 'Vor / zurück'],
      ['↑ ↓', 'Stufe in der Tonart'],
      ['Shift ↑ ↓', 'Halbton'],
      ['N', 'Noten eingeben an/aus'],
      ['T', 'Triole an/aus'],
      ['L', 'Haltebogen zur nächsten Note'],
      ['Shift L', 'Bindebogen'],
      ['O', 'Original an/aus'],
      ['+ −', 'Noten größer/kleiner'],
      ['K', 'Takte prüfen an/aus'],
      ['Enter', 'Takt stimmt (beim Prüfen)'],
      ['Bild ↑ ↓', 'Im Original blättern'],
      ['A–H', 'Ton setzen (beim Eingeben: neue Note)'],
      ['Shift A–H', 'Zum Akkord dazu'],
      ['Strg ↑ ↓', 'Oktave hoch / runter'],
      ['S', 'Andere Saite (Tab)'],
      ['V', 'Stimme 1 / 2'],
      ['Shift V', 'Note in die andere Stimme'],
      ['1–5', 'Länge'],
      ['.', 'Punkt'],
      ['Entf', 'Löschen'],
      ['Einfg', 'Pause einfügen'],
      ['Shift ← →', 'Noten und Takte markieren (Strg: taktweise)'],
      ['Strg C / X / V', 'Takte kopieren / ausschneiden / einfügen'],
      ['Strg Shift V', 'Takte überschreiben'],
      ['Strg Einfg', 'Leerer Takt dahinter (Shift: davor)'],
      ['Strg Entf', 'Takte löschen'],
      ['Esc', 'Markierung aufheben'],
      ['Strg Z / Y', 'Rückgängig / wiederholen'],
      ['Strg S', 'Speichern'],
    ],
    cantPlay: 'Keine freie Saite erreicht diesen Ton.',
    phone: 'Der Editor braucht einen Computer: Tastatur und großen Bildschirm.',
    notTab: 'Bearbeiten geht nur mit Guitar-Pro-Dateien.',
    loading: 'Lädt…',
    nothingToSave: 'Noch nichts geändert, nichts zu speichern.',
    zoomTitle: (larger) => `Noten ${larger ? 'größer' : 'kleiner'} (${larger ? '+' : '−'}, Strg + Mausrad)`,
    check: {
      toggle: 'Takte prüfen',
      toggleTitle: 'Takt für Takt durchgehen und abhaken, was mit dem Original übereinstimmt (K)',
      title: 'Takte prüfen',
      progress: (n, total) => `${n} von ${total} Takten geprüft`,
      barProblem: 'dieser Takt geht nicht auf',
      ok: 'Takt stimmt',
      okTitle: 'Takt abhaken und zum nächsten ungeprüften (Enter)',
      notOk: 'Haken entfernen',
      notOkTitle: 'Haken an diesem Takt entfernen (Shift + Enter)',
      nextUnchecked: 'Nächster ungeprüfter',
      nextProblem: 'Nächster Takt, der nicht aufgeht',
      cell: (n, ok, bad) => `Takt ${n}${ok ? ', geprüft' : ''}${bad ? ', geht nicht auf' : ''}`,
      allDone: 'Alle Takte geprüft.',
    },
    originalButton: 'Original',
    originalTitle: 'Fotos oder PDF zum Vergleichen neben den Noten zeigen (O)',
    original: {
      title: 'Original',
      pickTitle: 'Original wählen',
      pickHint: 'Hake die Seiten dieses Stücks in Lesereihenfolge an (die Nummern zeigen sie). Sie erscheinen als eine Folge von Seiten und werden für dieses Stück gemerkt.',
      search: 'Noten suchen',
      none: 'In diesem Ordner liegen keine Fotos oder PDFs. Wähle sie unten vom Computer.',
      hiddenTitle: 'Fotoordner',
      hiddenHint: 'Ordner, deren Name mit einem Punkt beginnt (z. B. .fotos), bleiben aus der Bibliothek raus; ihre Fotos gibt es nur hier.',
      libraryTitle: 'In der Bibliothek',
      noMatch: 'Nichts passt zur Suche.',
      ticked: (n, total) => `${n} von ${total}`,
      all: 'Alle',
      none2: 'Keine',
      allTitle: 'Alle Fotos in diesem Ordner anhaken, in Lesereihenfolge',
      noneTitle: 'Alle Haken in diesem Ordner entfernen',
      fromComputer: 'Fotos oder PDFs vom Computer …',
      fromComputerHint: 'Nur für diesen Besuch: Dieser Browser kann sich Dateien außerhalb des Ordners nicht merken.',
      fromComputerRemembered: 'Von überall auf diesem Rechner, Reihenfolge nach Dateiname. Wird für dieses Stück auf diesem Rechner gemerkt; verschiebst du die Dateien, wähl sie neu.',
      fileTypes: 'Fotos und PDFs',
      askAccess: (n) => `Der Browser fragt einmal pro Besuch, bevor er Dateien außerhalb des Ordners zeigt (${n === 1 ? 'eine Datei' : `${n} Dateien`}).`,
      allow: 'Original anzeigen',
      moved: 'Die Dateien liegen nicht mehr dort (verschoben oder gelöscht). Wähl sie bitte neu.',
      cancel: 'Abbrechen',
      use: (n) => (n > 1 ? `Diese ${n} zeigen` : 'Zeigen'),
      change: 'Anderes Original wählen',
      page: (n, total) => `${n} / ${total}`,
      prevPage: 'Vorige Seite (Bild ↑)',
      nextPage: 'Nächste Seite (Bild ↓)',
      zoomIn: 'Vergrößern (Strg + Mausrad)',
      zoomOut: 'Verkleinern (Strg + Mausrad)',
      fitWidth: 'Auf Breite',
      close: 'Original ausblenden (O)',
      resize: 'Ziehen ändert die Breite',
      error: (msg) => `Ließ sich nicht öffnen: ${msg}`,
    },
    bars: {
      one: (n) => `Takt ${n}`,
      range: (a, b) => `Takte ${a}–${b}`,
      marked: (n) => `${n} Takte markiert · Esc`,
      markHint: 'Shift ← → oder Shift-Klick markiert mehr.',
      fromBar: (n) => `Ab Takt ${n}`,
      fromBarHint: 'Taktart, Tempo und Tonart ab hier bis zum nächsten Wechsel. Takt 1: unter „Stück“.',
      removeChange: 'Wechsel entfernen: weiter wie im Takt davor',
      copy: 'Kopieren',
      copyTitle: 'Diese Takte mit allen Spuren kopieren (Strg+C)',
      cut: 'Ausschneiden',
      cutTitle: 'Diese Takte kopieren und löschen (Strg+X)',
      paste: 'Einfügen',
      pasteTitle: (n, after) => `${n === 1 ? 'Den kopierten Takt' : `Die ${n} kopierten Takte`} hinter Takt ${after} einfügen (Strg+V)`,
      nothingCopied: 'Erst Takte kopieren (Strg+C).',
      overwrite: 'überschreiben',
      overwriteTitle: (from) => `Die kopierten Takte über Takt ${from} und die folgenden schreiben (Strg+Shift+V)`,
      clip: (n) => `Kopiert: ${n === 1 ? '1 Takt' : `${n} Takte`}`,
      before: 'Takt davor',
      beforeTitle: 'Leeren Takt davor einfügen (Strg+Shift+Einfg)',
      after: 'Takt dahinter',
      afterTitle: 'Leeren Takt dahinter einfügen (Strg+Einfg)',
      remove: 'Löschen',
      removeTitle: 'Diese Takte aus allen Spuren löschen (Strg+Entf)',
      copied: (n) => `${n === 1 ? '1 Takt' : `${n} Takte`} kopiert`,
      lastBar: 'Der letzte Takt lässt sich nicht löschen.',
      sectionsRemoved: (n) => (n === 1 ? 'Ein Übe-Abschnitt hatte keine Takte mehr und wurde entfernt.' : `${n} Übe-Abschnitte hatten keine Takte mehr und wurden entfernt.`),
    },
    repeat: {
      title: 'Wiederholung',
      repeat: (bars) => `${bars} wiederholen`,
      repeatTitle: 'Wiederholungszeichen um diese Takte setzen (mehr markieren mit Shift ← → oder Shift-Klick)',
      count: 'Wie oft',
      countTitle: (n) => `Wird insgesamt ${n}-mal gespielt`,
      less: 'Einmal weniger',
      more: 'Einmal mehr',
      remove: 'entfernen',
      removeTitle: 'Wiederholungszeichen und Volten entfernen (die Takte bleiben)',
      volta: 'Volta',
      voltaTitle: (n, bars) => `${bars}: beim ${n}. Mal gespielt (Volta ${n}.)`,
      order: 'Spielfolge',
      orderTitle: 'Die Takte in der Reihenfolge, in der sie gespielt werden',
      overlaps: (bars) => `Das überschneidet sich mit der Wiederholung ${bars}.`,
      cant: 'Diese Takte lassen sich nicht wiederholen.',
    },
    lossNote: 'Gespeichert wird, was alphaTab versteht; seltene Guitar-Pro-Details (Klangeinstellungen, manche Effekte) können verloren gehen. Beim ersten Speichern bleibt das Original erhalten.',
  },
  song: {
    drawerTabs: { practice: 'Üben', sections: 'Abschnitte', sound: 'Klang', notes: 'Notizen' },
    editSections: 'Bearbeiten',
    editDone: 'Fertig',
    restShort: 'Pause nach dem Loop',
    focus: 'Fokusmodus: nur die Noten',
    focusExit: 'Fokusmodus beenden',
    wholeSong: 'Ganzer Song',
    sectionPick: 'Abschnitt zum Loopen',
    cleanShort: '✓ Sauber',
    notationView: 'Ansicht',
    notationViews: { both: 'Noten + Tabs', score: 'Noten', tab: 'Tabs' },
    notationViewTitle: 'Noten, Tabs oder beides (gilt für alle Songs)',
    notationSize: 'Größe',
    notationSmaller: 'Noten kleiner (mehr Takte im Bild)',
    notationLarger: 'Noten größer',
    player: 'Player',
    toStart: 'Zurück zum Anfang (Esc)',
    loopBarsLong: (from, to) => `⟳ Takte ${from}–${to}`,
    loopOptions: 'Loop-Takte und Pause',
    loopHint: 'Oder im Tab über Takte ziehen; Shift-Klick erweitert.',
    sound: 'Klang',
    soundTitle: 'Spur, Mix, Capo und Gitarrenklang',
    capoShort: (fret) => (fret ? `Capo ${fret}` : 'Ohne Capo'),
    panelHide: 'Seitenleiste einklappen',
    panelShow: 'Seitenleiste ausklappen',
    keys: 'Tastenkürzel (?)',
    loopBars: (from, to) => `⟳ ${from}–${to}`,
    moreControls: 'Weitere Regler, Abschnitte und Notizen',
    readError: (msg) => `Datei konnte nicht gelesen werden: ${msg}`,
    cleanSections: (tempo, names) => `✓ Sauber bei ${tempo}%: ${names}`,
    cleanSession: (tempo) => `✓ Sauber bei ${tempo}%, mit dieser Übungssession gespeichert`,
    notFound: 'Song nicht gefunden',
    notInFolder: 'ist nicht (mehr) im Ordner.',
    backToLibrary: 'Zurück zur Bibliothek',
    loadingTab: 'Tab wird geladen…',
    error: (msg) => `Fehler: ${msg}`,
    sections: 'Abschnitte',
    notes: 'Notizen',
    notesPlaceholder: 'Fingersätze, knifflige Stellen, Ziele…',
    help: (
      <>
        <b>Loop:</b> über Takte ziehen, Shift-Klick erweitert.
        <br />
        <b>Tasten:</b> Leertaste Play/Pause · L Loop an/aus · +/− Tempo · Esc zum Anfang · T Timer · C sauber · F Fokus · S Musik stumm
      </>
    ),
    keySpace: 'Leertaste',
    pause: '❚❚ Pause',
    play: '▶ Play',
    barOf: (a, b) => `Takt ${a} / ${b}`,
    loadingSounds: 'Klänge werden geladen…',
    muteMusic: 'Musik stumm (S): Cursor und Metronom laufen weiter',
    unmuteMusic: 'Musik wieder an (S)',
    musicMuted: 'Musik stumm',
    music: 'Musik',
    musicOn: 'An',
    musicOff: 'Stumm',
    loopTitle: 'Loop an/aus (L)',
    selectBarsFirst: 'Wähle zuerst Takte im Tab',
    loop: '⟳ Loop',
    bars: 'Takte',
    to: 'bis',
    removeLoop: 'Loop entfernen',
    stop: 'Stopp (Esc)',
    loopFrom: 'Loop ab Takt',
    loopTo: 'Loop bis Takt',
    tempo: 'Tempo',
    restTitle: 'Takte Pause, bevor der Loop von vorn beginnt',
    restLabel: 'Pause zwischen Wiederholungen',
    noRest: 'Keine Pause',
    rest: (n) => `${n} ${n1(n, 'Takt', 'Takte')} Pause`,
    slower: 'Langsamer (−)',
    faster: 'Schneller (+)',
    resetTempo: 'Doppelklick setzt auf 100% zurück',
    metronome: 'Metronom',
    countIn: 'Einzählen',
    trainerTitle: 'Tempo-Trainer: Tempo Schritt für Schritt steigern',
    trainer: 'Tempo-Trainer',
    trainerButton: 'Trainer',
    trackTitle: (kind) => `Spur: ${kind}`,
    track: 'Spur',
    capoSound: 'Capo',
    capoTitle: (capo) =>
      capo
        ? `Der Tab ist für Capo ${capo} notiert. Wähle, wie die Wiedergabe klingen soll, z. B. ohne Capo oder in einem anderen Bund. Der Tab selbst bleibt unverändert.`
        : 'Wiedergabe wie mit Capo in diesem Bund: alles klingt so viele Halbtöne höher. Der Tab selbst bleibt unverändert.',
    capoAsWritten: (capo) => (capo ? `${capo} (wie notiert)` : 'Ohne (wie notiert)'),
    capoAt: (fret) => `Bund ${fret}`,
    capoNone: 'Ohne',
    guitarLabel: 'Gitarre',
    guitarTitle: 'Spiele die Gitarrenspuren mit einem anderen Klang. Bass und Schlagzeug bleiben.',
    guitarSounds: { tab: 'Wie im Tab', steel: 'Akustik (Stahl)', nylon: 'Nylon', clean: 'E-Gitarre clean', crunch: 'Crunch', distorted: 'Verzerrt' },
    mixTitle: 'Spuren stumm oder solo schalten',
    mix: 'Mix',
    mixLabel: 'Spur-Mix',
    shown: 'angezeigt',
    mute: 'Stumm',
    solo: 'Solo',
    playAlongTitle: 'Mitspielen: alles außer der Spur, die du siehst',
    playAlong: 'Mitspielen',
    onlyThis: 'Nur diese Spur',
    reset: 'Zurücksetzen',
    timerOnTitle: 'Übungszeit zählt auch ohne Wiedergabe. Klick zum Stoppen (T).',
    timerOffTitle:
      'Übungszeit zählt, während der Tab spielt. Klick, damit sie auch ohne Wiedergabe zählt, z. B. wenn du ohne Play mitspielst (T).',
    timerOn: 'Timer an',
    timer: 'Timer',
  },
  sections: {
    label: 'Abschnitte',
    chipTitle: (bars, status) => `${bars} · ${status}. Klick zum Loopen, Shift-Klick zum Verketten.`,
    cleanTitle: (tempo) => `Sauber bei ${tempo}% gespielt? Bestätige es (C). Nur bestätigte Tempi zählen als deine Bestmarke.`,
    cleanAt: (tempo) => `✓ Sauber bei ${tempo}%`,
    exists: (bars) => `${bars} ist schon ein Abschnitt`,
    addTitle: (bars) => `${bars} als Abschnitt hinzufügen`,
    add: '+ Loop als Abschnitt',
    importMarkers: (n) => `${n} ${n1(n, 'Marker', 'Marker')} übernehmen`,
    empty:
      'Gliedere den Song in Abschnitte wie Intro, Strophe oder Solo und verfolge jeden einzeln. Wähle Takte im Tab und füge den Loop als Abschnitt hinzu.',
    loopThis: 'Diesen Abschnitt loopen',
    name: 'Name des Abschnitts',
    delete: 'Abschnitt löschen',
    confirmDelete: (name) => `Abschnitt „${name}“ löschen?`,
    bars: 'Takte',
    status: 'Status des Abschnitts',
    bestTitle: (last) =>
      `Höchstes Tempo, das du mit „✓ Sauber“ bestätigt hast${last ? `. Zuletzt abgespielt bei ${last}%.` : '.'}`,
    clean: (n) => `Sauber ${n}%`,
    played: (n) => `Abgespielt ${n}%`,
    notPlayed: 'Noch nicht bestätigt',
    footer: 'Einen Loop sauber gespielt? Drück das ✓ an seinem Chip über den Noten (oder C): Es zählt für jeden Abschnitt im Loop. Shift-Klick verkettet Abschnitte.',
  },
  trainer: {
    title: 'Tempo-Trainer',
    bars: (a, b) => `Takte ${a}–${b}`,
    wholeSong: 'den ganzen Song (kein Loop gesetzt)',
    from: 'Von',
    to: 'bis',
    every: '% alle',
    loops: (n) => (n === 1 ? 'Wiederholung' : 'Wiederholungen'),
    stop: 'Trainer stoppen',
    start: 'Trainer starten',
    loopsWhat: (what) => `Loopt ${what}`,
    repetition: (n, of, tempo) => `Wiederholung ${n} von ${of} bei ${tempo}%`,
    reached: (tempo) => `Ziel erreicht: ${tempo}%`,
  },
  sheet: {
    player: 'Seiten und Timer',
    moreControls: 'Metronom, Ansicht und Notizen',
    openError: (photo, msg) => `${photo ? 'Die Fotos konnten' : 'Das PDF konnte'} nicht geöffnet werden: ${msg}`,
    notFound: 'Noten nicht gefunden',
    pages: (a, b) => `Seiten ${a}–${b}`,
    page: (n) => `Seite ${n}`,
    fitPage: 'Ganze Seite',
    fitWidth: 'Seitenbreite',
    kindPhotos: 'Noten (Fotos)',
    kindPhoto: 'Noten (Foto)',
    kindPdf: 'Noten (PDF)',
    notesTitle: 'Notizen zeigen oder ausblenden',
    notes: 'Notizen',
    pause: 'Pause',
    resume: 'Weiter',
    startPractice: 'Üben starten',
    prevPage: 'Vorige Seite',
    prevTitle: '← oder Bild auf',
    nextPage: 'Nächste Seite',
    nextTitle: '→ oder Bild ab',
    cleanTitle: 'Graustufen mit mehr Kontrast, damit das Papier weiß wird',
    cleanUp: 'Aufhellen',
    view: 'Ansicht',
    standTitle: 'Seiten nebeneinander, gemeinsam umgeblättert',
    stand: 'Notenständer',
    scrollTitle: 'Alle Seiten in einer Spalte',
    scroll: 'Scrollen',
    zoomOut: 'Verkleinern',
    zoomOutTitle: 'Verkleinern (−)',
    zoom: 'Zoom',
    zoomIn: 'Vergrößern',
    zoomInTitle: 'Vergrößern (+)',
    loading: 'Wird geladen…',
    keys: (turn) => (
      <>
        <b>Tasten:</b> {turn && '← → oder Bild auf/ab blättern · '}Leertaste startet/pausiert den Timer · M Metronom · +/− Zoom
      </>
    ),
  },
  metronome: {
    title: 'Metronom an/aus (M)',
    label: 'Metronom',
    slower: 'Langsamer',
    faster: 'Schneller',
    bpm: 'Viertel pro Minute',
    bpmTitle: 'Tempo in Vierteln pro Minute, auch im 6/8- oder 7/8-Takt',
    meterLabel: 'Taktart',
    custom: 'Andere',
    numerator: 'Schläge pro Takt',
    denominator: 'Notenwert',
    tapTitle: 'Tippe ein paarmal im Takt, um das Tempo zu setzen',
    tap: 'Tippen',
    options: 'Klang & Akzente',
    optionsLabel: 'Klang und Akzente des Metronoms',
    accents: 'Akzente',
    accentDot: (n, level) => `Schlag ${n}: ${level} (klicken zum Ändern)`,
    levels: ['stumm', 'leise', 'normal', 'betont'],
    accentHint: 'Schlag antippen: betont → normal → leise → stumm',
    grouping: 'Gruppierung',
    mainOnly: 'Nur Hauptschläge',
    mainOnlyHint: (grouping) => `klickt nur am Anfang jeder Gruppe (${grouping})`,
    subdivision: 'Unterteilung (leise)',
    subdivisions: { 1: 'Keine', 2: 'Achtel', 3: 'Triolen', 4: 'Sechzehntel' },
    volume: 'Lautstärke',
  },


  settings: {
    title: 'Einstellungen',
    soundTitle: 'Gitarrenklang',
    soundIntro: 'Auf diesem Gerät. Songs, die du ab jetzt öffnest, klingen so; Bass und Schlagzeug bleiben, wie sie sind.',
    guitars: { 24: 'Nylon', 25: 'Akustik (Stahl)', 26: 'Jazz', 27: 'E-Gitarre clean', 28: 'Gedämpft', 29: 'Crunch', 30: 'Verzerrt', 31: 'Flageolett' },
    more: 'Weitere Gitarren (nur wenn ein Tab sie nutzt)',
    samples: 'Klang',
    samplesNew: 'Natürlich',
    samplesOld: 'Retro',
    samplesTitle: 'Natürlich: detaillierte Gitarren-Samples (GeneralUser GS). Retro: die kleine, einfache Soundfont, ohne Regler.',
    volume: 'Lautstärke',
    brightness: 'Helligkeit',
    release: 'Ausklang',
    dark: 'dunkel',
    bright: 'hell',
    short: 'kurz',
    long: 'lang',
    db: (v: number) => `${v > 0 ? '+' : ''}${v} dB`,
    listen: '▶ Anhören',
    stop: '■ Stopp',
    reset: 'Zurücksetzen',
    resetAll: 'Alle Gitarren zurücksetzen',
    changed: 'geändert',
    timesTitle: 'Ordner öffnen',
    timesIntro: 'So lange hat es beim letzten Mal auf diesem Gerät gedauert.',
    times: {
      ready: 'Bis die App da war',
      access: 'Zugriff erlauben (mit der Frage des Browsers)',
      library: 'library.json lesen',
      scan: (files) => `Ordner durchsuchen (${files} ${n1(files, 'Datei', 'Dateien')})`,
      scanLater: (files) => `Ordner im Hintergrund durchsuchen (${files} ${n1(files, 'Datei', 'Dateien')})`,
      titles: (n) => `Titel lesen (${n} ${n1(n, 'Tab', 'Tabs')})`,
      running: 'läuft …',
    },
  },

  history: {
    title: 'Verlauf',
    weekdays: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
    noPractice: 'Nicht geübt',
    noPracticeLower: 'nicht geübt',
    streak: 'Aktuelle Serie',
    days: (n) => `${n} ${n1(n, 'Tag', 'Tage')}`,
    thisWeek: 'Diese Woche',
    allTime: 'Insgesamt',
    sessions: (n) => `${n} ${n1(n, 'Session', 'Sessions')}`,
    dashboard: 'Übersicht',
    overview: 'Überblick',
    songs: 'Songs',
    timeRange: 'Zeitraum',
    ranges: { '4w': '4 Wochen', '3m': '3 Monate', '6m': '6 Monate', '12m': '12 Monate' },
    prevMonth: 'Voriger Monat',
    nextMonth: 'Nächster Monat',
    today: 'Heute',
    calendarLabel: (month) => `Übungsminuten, ${month}`,
    legend: 'Legende',
    less: 'Weniger',
    more: 'Mehr',
    legendNote: 'Minuten pro Tag: 1–14 · 15–29 · 30–59 · 60+',
    perWeek: 'Minuten pro Woche',
    perWeekSub: (avg, active, weeks) => `Ø ${avg} · geübt in ${active} von ${weeks} Wochen · Wochen beginnen am Montag`,
    perSong: 'Zeit pro Song',
    yourLibrary: 'Deine Bibliothek',
    recentlyMastered: 'Sitzt seit Kurzem',
    noPracticeDay: 'An diesem Tag nicht geübt.',
    col: { time: 'Uhrzeit', song: 'Song', minutes: 'Minuten', maxTempo: 'Max. Tempo' },
    fileNotFound: 'Datei nicht gefunden',
    noSongs: 'Für diesen Zeitraum gibt es keine Songs.',
    noSongsHint: 'Songs erscheinen hier, sobald du sie übst oder auf „In Arbeit“ setzt.',
    songsOverTime: 'Songs im Zeitverlauf',
    session: 'Session',
    min: 'Min.',
    last: 'Zuletzt',
    peakLabel: (n) => `Minuten pro Woche, Spitze ${n} Min.`,
    peak: 'Spitze',
    staleNote: (days) =>
      `In Arbeit oder Auffrischen, aber seit mehr als ${days} Tagen nicht geübt. Klick auf einen Song zeigt Tempo und Abschnitte.`,
    inSessions: (time, n) => `${time} in ${n} ${n1(n, 'Session', 'Sessions')}`,
    cleanUpTo: (n) => `Sauber bis ${n}%`,
    playedUpTo: (n) => `Abgespielt bis ${n}%`,
    sectionsAria: (m, l, n) => `${m} sitzen, ${l} in Arbeit, ${n} neue Abschnitte`,
    sectionsMastered: (m, of) => (
      <>
        <b>{m}</b> von {of} Abschnitten sitzen
      </>
    ),
    practice: 'Üben ▶',
    sheetNoTempo: 'Noten: nur Übungszeit, kein Tempo.',
    cleanLegend: 'sauber (von dir bestätigt)',
    playedLegend: 'abgespielt',
    noSessions: (last) => `Keine Sessions in diesem Zeitraum${last ? ` (zuletzt am ${last})` : ''}.`,
    stale: 'Bleibt liegen',
  },
  charts: {
    weeklyLabel: 'Übungsminuten pro Woche',
    thisWeekPrefix: 'Diese Woche, ',
    noPractice: 'nicht geübt',
    thisWeek: 'Diese Woche',
    noPracticePeriod: 'In diesem Zeitraum nicht geübt.',
    otherSongs: (n) => `${n} ${n1(n, 'weiterer Song', 'weitere Songs')}`,
    noSongs: 'Noch keine Songs.',
    since: (status, date) => `${status} seit ${date}`,
    tick: (day, min, tempo) => `${day}: ${min} Min.${tempo ? `, bis ${tempo}%` : ''}`,
    tempoLabel: (best, target) =>
      `Tempo pro Session: abgespielt und als sauber bestätigt${best ? `, sauber bis ${best}%` : ''}, Ziel ${target}%`,
    target: (n) => `Ziel ${n}%`,
    playedDot: (day, n) => `${day}: abgespielt bis ${n}%`,
    cleanDot: (day, n) => `${day}: sauber bei ${n}%`,
  },

  guide: {
    title: 'Anleitung',
    startTitle: 'In 3 Schritten loslegen',
    steps: [
      {
        title: 'Ordner öffnen',
        text: 'Wähle den Ordner mit deinen Tabs, PDFs und Fotos. In Chrome oder Edge erlaubst du Lesen und Schreiben.',
        note: 'Erst mal nur schauen? „Demo ausprobieren“ auf der Startseite.',
      },
      { title: 'Songs auf „In Arbeit“ setzen', text: 'In der Bibliothek wählst du, was du gerade lernst. Den Rest merkst du dir auf der Merkliste.' },
      {
        title: 'Im Plan auf ▶ drücken',
        text: (
          <>
            Der Plan schlägt dir Songs vor und öffnet sie beim nächsten Abschnitt. Loopen, langsamer stellen, und was
            sauber klappt, mit <b>✓ Sauber</b> bestätigen.
          </>
        ),
      },
    ],
    groups: [
      {
        title: 'Einrichten',
        questions: [
          [
            'Welche Dateien zeigt die App?',
            <>
              Guitar-Pro-Dateien (<code>.gp3</code>, <code>.gp4</code>, <code>.gp5</code>, <code>.gpx</code>,{' '}
              <code>.gp</code>), PDFs und Fotos (<code>.jpg</code>, <code>.png</code>) aus deinem Ordner und allen
              Unterordnern. Ordnernamen werden zu Tags: <code>Klassik/Tarrega/Lagrima.pdf</code> bekommt Klassik und
              Tarrega (siehe nächste Frage). Ein Ordner nur mit Fotos ist ein Stück; seine Seiten sind die Fotos, sortiert nach Dateiname.
            </>,
          ],
          [
            'Wie lege ich meinen Ordner am besten an?',
            <>
              Sortiere nach dem, wonach du später filtern willst: Jeder Ordnername wird zum Tag. Bewährt hat sich eine
              erste Ebene nach Stil (Klassik, Folk, Metal, Etüden) und eine zweite nach Komponist oder Band. Dann zeigt
              „Klassik“ oder „Tarrega“ im Filter der Bibliothek genau diese Stücke, und ✕ lässt sie weg. Auch
              Wochenziele wie „Klassik: 2 Songs“ zählen nach diesen Tags. Ändern kannst du Tags jederzeit.
              <pre class="tree">{`Gitarre/
├─ Klassik/
│  ├─ Romance.gp5         → Klassik
│  └─ Tarrega/
│     └─ Lagrima.pdf      → Klassik, Tarrega
├─ Folk/
│  └─ Greensleeves.gp     → Folk
├─ Metal/
│  └─ Iron Gallop.gp      → Metal
├─ Etüden/
│  └─ Carcassi Nr. 7/     ← nur Fotos: ein Stück
│     ├─ 1.jpg
│     └─ 2.jpg
└─ library.json           ← schreibt die App`}</pre>
            </>,
          ],
          [
            'Ich habe eine Datei umbenannt oder verschoben. Und jetzt?',
            'Dateien werden über ihren Pfad erkannt, der alte Eintrag erscheint deshalb als verwaist. Ganz unten in der Bibliothek räumst du verwaiste Einträge und alte Tags in einem Rutsch auf.',
          ],
          [
            'Wo landen meine Übungsdaten?',
            <>
              Mit Chrome oder Edge in der <code>library.json</code> in deinem Ordner. Firefox und andere Browser können
              den Ordner nur lesen: Wähle ihn bei jedem Besuch neu; deine Übungsdaten bleiben im Browser. Löschst du
              seine Website-Daten, sind sie weg; sichere sie deshalb ab und zu mit „library.json herunterladen“ unten in
              der Bibliothek. Nichts verlässt deinen Computer.
            </>,
          ],
          [
            'Was genau wird erfasst?',
            <ul>
              <li>
                <b>Sessions</b>: Spielzeit pro Stück, solange die Wiedergabe oder der Übungstimer läuft (starte den Timer
                von Hand, damit auch Mitspielen ohne Wiedergabe zählt), gespeichert ab 1 Minute.
              </li>
              <li>
                <b>Tempo</b>: das höchste gespielte Tempo jeder Session und die Tempi, die du mit ✓ Sauber bestätigt
                hast.
              </li>
              <li>
                <b>Plan</b>, <b>Status</b> mit dem Datum jeder Änderung, <b>Abschnitte</b>, wo du aufgehört hast, deine
                Notizen und Angaben.
              </li>
            </ul>,
          ],
          [
            'Kann ich an mehreren Computern oder am Handy üben?',
            'Leg deinen Tab-Ordner in einen Cloud-Ordner (OneDrive, Dropbox, Nextcloud…); mit Chrome oder Edge wandert die library.json mit. Mit Firefox nimmst du sie per „library.json herunterladen“ und „library.json einlesen“ mit. Am Handy (Chrome auf Android) öffnest du einen Ordner auf dem Handy; er hat seine eigenen Übungsdaten.',
          ],
        ],
      },
      {
        title: 'Üben',
        questions: [
          [
            'Wie loope ich eine Stelle?',
            <>
              Über Takte ziehen, oder einen Takt anklicken und einen anderen mit Shift-Klick. <kbd>L</kbd> schaltet den
              Loop an und aus. Mit <b>▾</b> daneben tippst du die Takte ein und stellst eine Pause zwischen den
              Wiederholungen ein. Der kleine Knopf neben Play (<kbd>Esc</kbd>) springt zurück an den Anfang des Loops.
            </>,
          ],
          [
            'Wie übe ich langsamer?',
            <>
              Tempo von 25 bis 150 % mit <kbd>+</kbd> und <kbd>−</kbd>, mit Metronom und Einzählen (<b>▾</b> neben dem
              Metronom: Einzählen, Klang, Akzente, Lautstärke). Der <b>Tempo-Trainer</b> fängt langsam an und wird nach
              einer festen Zahl von Wiederholungen schneller.
            </>,
          ],
          [
            'Wie teile ich einen Song in Abschnitte?',
            'Speichere einen Loop als Abschnitt oder übernimm die Marker des Songs. Klick auf einen Abschnitt loopt ihn, Shift-Klick verkettet mehrere. Jeder Abschnitt hat seinen eigenen Status und sein schnellstes sauberes Tempo.',
          ],
          [
            'Wann zählt ein Tempo als geschafft?',
            <>
              Nur wenn du es mit <b>✓ Sauber</b> bestätigst (<kbd>C</kbd>; am Handy unter ⋯ → Üben). Abspielen allein
              zählt nie als Bestmarke.
            </>,
          ],
          [
            'Wie sehe ich nur Tabs oder nur Noten?',
            <>
              <b>Noten + Tabs · Noten · Tabs</b> neben dem Titel (am Handy unter ⋯ → Klang). Bei Tabs allein bleibt der
              Rhythmus sichtbar: Hälse und Balken unter den Bundzahlen. Die Wahl gilt auf diesem Gerät für alle Songs.
            </>,
          ],
          [
            'Kann ich mit Capo oder anderem Gitarrenklang spielen?',
            <>
              Unter <b>Klang</b> neben dem Titel (am Handy ⋯ → Klang): <b>Capo</b> stellt ein, wie die Wiedergabe
              klingt, mit oder ohne Capo, egal wie der Tab notiert ist; <b>Gitarre</b> spielt die Gitarrenspuren als
              Akustik, Nylon, Clean, Crunch oder Verzerrt. Der Tab selbst bleibt unverändert.
            </>,
          ],
          [
            'Wie blende ich alles andere aus?',
            <>
              Der Knopf für den <b>Fokusmodus</b> unten rechts im Tab (<kbd>F</kbd>) zeigt nur die Noten und eine kleine
              Leiste mit Play, Tempo, Abschnitten und ✓ Sauber. <b>− 100 % +</b> macht die Noten kleiner oder größer, von
              70 bis 175 %.
            </>,
          ],
          [
            'Wie übe ich mit PDFs oder Fotos?',
            'Zwei Seiten nebeneinander wie auf dem Notenständer oder eine scrollende Spalte. Umblättern mit den Pfeiltasten oder Bild auf/ab, das senden die meisten Fußschalter. Das Metronom dort kennt Taktarten wie 6/8 oder 7/8, Akzente und Unterteilungen.',
          ],
        ],
      },
      {
        title: 'Planen',
        questions: [
          [
            'Was übe ich heute?',
            'Der Plan stellt die Liste für heute aus deiner Routine oder aus Vorschlägen zusammen: Songs, die du lernst oder auffrischst, zuerst die, die einem offenen Wochenziel helfen, dann die am längsten liegengebliebenen. ▶ öffnet ein Stück beim nächsten Abschnitt. Gib einem Eintrag eine Zeit, dann erinnert dich der Player, wenn sie um ist.',
          ],
          [
            'Wie setze ich mir Ziele?',
            'Ein Tagesziel in Minuten und Wochenziele wie „Klassik: 2 Songs“; sie zählen von selbst, oder du hakst sie ab. Hast du dein Ziel erreicht, bewerte den Tag: zäh, okay oder super.',
          ],
          [
            'Wo sehe ich meinen Fortschritt?',
            'Im Verlauf: jede Minute im Kalender, und pro Song Status-Phasen, Sessions und Tempo-Kurve.',
          ],
        ],
      },
    ],
    keysTitle: 'Tasten',
    keys: [
      [['Leertaste'], 'Play / Pause'],
      [['Esc'], 'Zurück zum Loop-Anfang'],
      [['L'], 'Loop an / aus'],
      [['+', '−'], 'Tempo'],
      [['C'], '✓ Sauber'],
      [['F'], 'Fokusmodus'],
      [['T'], 'Übungstimer'],
      [['S'], 'Musik stumm, Metronom läuft weiter (Tabs)'],
      [['M'], 'Metronom (Noten)'],
      [['←', '→'], 'Umblättern (Noten, Fußschalter)'],
      [['?'], 'Alle Tasten'],
    ],
  },

  info: {
    tabs: { why: 'Warum Riff ’n’ Griff', guide: 'Anleitung', imprint: 'Impressum', privacy: 'Datenschutz' },
    about: 'Über Riff ’n’ Griff',
    supportTitle: 'Riff ’n’ Griff unterstützen',
    supportText:
      'Riff ’n’ Griff ist kostenlos und bleibt es: keine Werbung, kein Konto, kein Tracking. Wenn es dir beim Üben hilft, kannst du etwas zu Hosting und neuen Funktionen beitragen. Jeder Betrag hilft, genauso wie ein Fehlerbericht oder eine Idee auf GitHub.',
    supportButton: 'Spendier mir einen Kaffee auf Ko-fi',
    features: 'Funktionen',
    feature: 'Funktion',
    previous: 'Zurück',
    next: 'Weiter',
    slideOf: (i, n, title) => `${i} von ${n}: ${title}`,
    tour: [
      { shot: 'song-sections', label: 'Üben', title: 'Deine eigenen Tabs, bereit zum Üben', text: 'Beliebige Takte loopen, bis auf 25 % verlangsamen, Metronom und Tempo-Trainer. Teile einen Song in Abschnitte, jeder mit dem Tempo, das du als sauber bestätigt hast.' },
      { shot: 'notation', label: 'Noten oder Tabs', title: 'Lies, wie du willst', text: 'Noten und Tabs, nur Noten oder nur Tabs: ein Schalter für alle deine Songs.' },
      { shot: 'focus', label: 'Fokus', title: 'Nur du und die Noten', text: 'Eine Taste blendet alles andere aus. Eine schmale Leiste behält Play, Tempo, Abschnitte und ✓ Sauber griffbereit.' },
      { shot: 'today', label: 'Plan', title: 'Immer wissen, was du übst', text: 'Ein Tagesziel und ein Plan aus den Songs, die du lernst, jeweils beim nächsten Abschnitt.' },
      { shot: 'analysis', label: 'Analyse', title: 'Sieh, wie du besser wirst', text: 'Jede Minute im Kalender, jeder Song mit Status und Tempo über die Zeit.' },
      { shot: 'library', label: 'Bibliothek', title: 'Alles an einem Ort', text: 'Tabs, PDFs und Fotos von Noten, sortiert nach Status und nach Tags aus deinen Ordnern.' },
      { shot: 'phones', only: 'computer', label: 'Am Handy', title: 'Üben, wo du willst', text: 'Dieselbe App auf dem Handy: Plan, Player und Fortschritt, für eine Hand gemacht.' },
      { shot: 'computer', only: 'phone', label: 'Am Computer', title: 'Mehr Platz am großen Bildschirm', text: 'Am Computer siehst du mehr Takte, deine Abschnitte neben den Noten und den ganzen Verlauf auf einen Blick.' },
    ],
    pillars: [
      { icon: 'practice', title: 'Üben', lead: 'Jede Stelle, bis sie sitzt.', points: ['Loops, Tempo ab 25 %, Metronom', 'Abschnitte mit sauberem Tempo', 'Noten oder Tabs, Fokusmodus'] },
      { icon: 'plan', title: 'Planen', lead: 'Wissen, was heute dran ist.', points: ['Status für jeden Song', 'Tagesziel und Plan', 'Kalender und Fortschritt'] },
      { icon: 'yours', title: 'Deins', lead: 'Deine Tabs, dein Rechner.', points: ['Kein Konto, kein Upload', 'Funktioniert offline', 'Kostenlos, ohne Werbung'] },
    ],
    compare: [
      ['Deine eigenen Tabs, PDFs, Fotos', 'ihr Katalog'],
      ['Status für jeden Song', 'Favoriten'],
      ['Fortschritt pro Abschnitt', ''],
      ['Tempo Schritt für Schritt steigern', 'Regler'],
      ['Übungsverlauf', ''],
      ['Ohne Konto', ''],
    ],
    yes: 'ja',
    no: 'nein',
    ready: (
      <>
        <b>Bereit?</b> Öffne deinen Tab-Ordner, setz ein paar Songs auf „In Arbeit“, und „Plan“ stellt dein Üben zusammen.{' '}
        <a href="#/guide">Anleitung</a>
      </>
    ),
    whyTitle: 'Bring deine eigenen Tabs mit. Riff ’n’ Griff behält das Lernen im Blick.',
    whyLead:
      'Tab-Seiten geben dir Songs. Was sie dir nicht geben, ist ein Überblick: an welchen Stücken du arbeitest, welche Teile schon sitzen, wie schnell du sie spielen kannst und wann du zuletzt geübt hast. Riff ’n’ Griff bringt keine eigenen Tabs mit. Es nimmt die Tabs und Noten, die du schon hast, und bringt Ordnung in dein Üben.',
    compareTitle: 'Im Vergleich mit Tab-Seiten',
    typicalSite: 'Typische Tab-Seite',
    licenses: [
      'alphaTab: Tab-Darstellung und Wiedergabe',
      'Sonivox-Soundfont',
      'GeneralUser-GS-Soundfont: Gitarren und Metronom',
      'Bravura-Notenschrift',
      'PDF.js: Noten-PDFs, mit seinen Schriften und Decodern',
      'Preact und Preact Signals',
      'idb-keyval',
      'Workbox: Offline-Unterstützung',
      'Schriften: Young Serif, Figtree, Oswald, Barlow',
      'Schrift: Yellowtail',
    ],
    licenseParts: 'Apache-2.0; BSD, MIT, OFL für Teile',
  },
};
