# Riff ’n’ Griff – Spezifikation

(Arbeitsname im Repo: RiffGriff)

Eigene Songsterr-Alternative: lokale Tabs ablegen, organisieren und damit üben.
Fokus: bessere Ablage und Übungsplanung als bei Songsterr; ganze Songs statt einzelner Riffs.

Stand: 2026-12-04 – MVP umgesetzt.

## Leitplanken
- Statische Single-Page-App ohne Backend, als PWA offline nutzbar
- Keine Tabs im Angebot: Nutzer öffnen eigene lokale Dateien, nichts wird hochgeladen
- Open Source unter eigenem GitHub-Account (Dymarz/RiffGriff)
- Öffentlich gehostet unter https://riffgriff.com, ohne Werbung; Spenden freiwillig über Ko-fi

## Entscheidungen
| Thema | Entscheidung |
|---|---|
| Plattform | Desktop. Chrome und Edge lesen und schreiben den Ordner (`library.json` im Ordner). Firefox, Safari und iPhone/iPad (ab iOS 18.4) lesen den Ordner nur; die Bibliotheksdaten liegen dort im Browser (IndexedDB), Sicherung per „library.json herunterladen/einlesen“. Wo kein Ordner geöffnet werden kann (z. B. ältere iPads), stehen ein Hinweis und die Demo. |
| Formate | Guitar Pro: `.gp3`, `.gp4`, `.gp5`, `.gpx`, `.gp` (GP6/7); Noten als `.pdf` oder Foto (`.jpg`, `.jpeg`, `.png`; ohne Player). HEIC geht nicht: Browser können es nicht lesen |
| MVP-Umfang | Stufe 1, schlank (siehe unten) |
| Lizenz | AGPL-3.0-or-later (`LICENSE`); Lizenzhinweise der Drittanbieter in `licenses.txt` und im Impressum |
| Sprache der Oberfläche | Englisch und Deutsch (du-Form). Beim ersten Besuch nach Browsersprache, umschaltbar in der Kopfleiste und auf der Startseite, Wahl pro Gerät. Screenshots bleiben englisch. |
| Limit „Learning“ | 5, nur als Hinweis |
| Protokoll | Es zählt die Zeit mit laufender Wiedergabe oder laufendem Übungs-Timer (von Hand startbar, Taste `T`); gespeichert ab 1 Minute, während des Übens jede Minute. Eine Session über Mitternacht wird auf die Tage aufgeteilt. |
| Verwaiste Einträge | Anzeigen und löschen; ihre Sessions bleiben dabei als Verlauf erhalten. Sind die meisten Einträge verwaist (vermutlich falscher Ordner), warnt die App und fragt vor dem Löschen zusätzlich nach. |
| Impressum | Bewusst unter Pseudonym (Dymi), ohne Anschrift; Entscheidung vom 7.12.2026 nach dem Review-Hinweis zu § 18 MStV / Art. 13 DSGVO, später neu abwägen. |
| Mehrere Tabs/Rechner | Vor jedem Schreiben wird `library.json` gelesen und bei fremden Änderungen dreifach zusammengeführt (`merge.ts`); eine neuere Formatversion (`LIBRARY_VERSION`) wird nicht geöffnet. |

## Technik
- TypeScript, Vite, alphaTab (Darstellung und Wiedergabe inkl. Soundfont)
- Preact + Signals für die Oberfläche
- Ordnerzugriff über File System Access API (`showDirectoryPicker`, Lese- und Schreibrecht)
- Das Ordner-Handle wird in IndexedDB gemerkt. Beim nächsten Start reicht ein Klick, um den Zugriff zu bestätigen.
- PWA über `vite-plugin-pwa`. App-Shell, alphaTab-Worker, Fonts und Soundfont werden für den Offline-Betrieb gecacht.
- Tests: Vitest für die Bibliothekslogik (Datenmodell, Heute-Sortierung, Protokoll)

## Datenablage: `library.json`
Liegt im gewählten Wurzelordner neben den Tabs. Unterordner werden rekursiv eingelesen.
Dateien werden über ihren **relativen Pfad** identifiziert. Wird eine Datei verschoben oder umbenannt, erscheint ihr Eintrag als „verwaist“ und lässt sich neu zuordnen (MVP: nur anzeigen und löschen).

```jsonc
{
  "version": 1,
  "songs": {
    "Metal/Master.gp5": {
      "title": "…",            // Vorbelegung aus der GP-Datei, überschreibbar
      "artist": "…",
      "tags": ["Metal"],
      "status": "learning",    // wishlist | learning | mastered | refresh
      "source": "selbst transkribiert / URL / Buch …",
      "notes": "",
      "addedAt": "2026-12-04",
      "statusLog": [           // Status-Verlauf, ab dem ersten Wechsel geschrieben
        { "date": "2026-12-04", "status": "wishlist" },
        { "date": "2026-12-10", "status": "learning" }
      ],
      "lastPage": 3,           // nur PDFs: zuletzt gezeigte Seite
      "metronome": { "bpm": 80, "beats": 4 }, // nur Noten: Metronom
      "pdfView": { "mode": "stand", "zoom": "page" }, // nur PDFs: stand | scroll; page | width | Faktor
      "mix": { "mute": [0], "solo": [] }, // Spuren stumm/solo (Index im Score)
      "lastPractice": {        // „nächste Stelle“ für die Heute-Ansicht
        "trackIndex": 0,
        "loop": { "fromBar": 17, "toBar": 24 },
        "tempoPercent": 80
      }
    }
  },
  "sessions": [
    { "song": "Metal/Master.gp5", "date": "2026-12-04T19:30:00", "minutes": 25, "maxTempoPercent": 85 }  // PDFs: 0
  ]
}
```

- Geschrieben wird mit kurzer Verzögerung (Debounce) nach jeder Änderung, damit nicht bei jedem Tastendruck gespeichert wird.
- Unbekannte Felder bleiben beim Speichern erhalten. So bleiben ältere und neuere App-Versionen kompatibel.

## MVP (Stufe 1)

### 1. Start / Ordner
- Ordner wählen oder den zuletzt genutzten Ordner erneut freigeben
- Ordner einlesen. `library.json` wird angelegt, falls sie fehlt.

### 2. Bibliothek
- Tabelle aller Songs mit Titel, Interpret, Tags, Status und „zuletzt geübt“
- Suche über Titel, Interpret und Tags. Filter nach Status und Tag. Tags ausblenden („Hide tag…“ oder Alt+Klick auf einen Tag): Songs mit einem ausgeblendeten Tag fallen aus der Liste; kombinierbar mit dem Tag-Filter (z. B. Metal, aber nicht Solo).
- Bearbeiten direkt in der Liste oder im Detailbereich: Tags, Status, Herkunft
- Limit für „Learning“: höchstens 5. Beim sechsten Song erscheint ein Hinweis, gesperrt wird nichts.

### 3. Stück (Player)
- Darstellung von Tab und Noten über alphaTab, Spurauswahl
- Play/Pause, Cursor folgt der Wiedergabe
- Loop: Taktbereich per Maus auswählen (Klick plus Shift-Klick), Loop an/aus
- Tempo 25–150 % in 5-%-Schritten, Metronom an/aus, Einzähler
- Notizfeld pro Song
- Loop-Bereich, Tempo und Spur werden als `lastPractice` gespeichert
- Tastatur: Leertaste spielt/pausiert, `L` schaltet den Loop, `+`/`-` ändert das Tempo

### 4. Heute
- Liste der Songs mit Status „Learning“ und „Needs refresh“. Am längsten nicht geübte Songs stehen oben.
- Jeder Eintrag zeigt die nächste Stelle (Loop-Bereich und Tempo). Ein Klick öffnet das Stück direkt dort.

### 5. Übungsprotokoll (minimal)
- Die Spielzeit pro Stück wird automatisch gemessen (bei laufender Wiedergabe oder laufendem Übungs-Timer).
- Beim Verlassen des Stücks wird eine Session gespeichert, wenn mindestens 1 Minute gespielt wurde.
- Die Bibliothek zeigt „zuletzt geübt“ und die Summe der Minuten.

### Akzeptanzkriterien
- Ein Ordner mit GP-Dateien in Unterordnern wird vollständig gelistet.
- Status- und Tag-Änderungen stehen nach einem Neuladen noch da (in `library.json` im Ordner).
- Ein Song lässt sich abspielen. Ein Loop über Takt X–Y wiederholt sich bei 60 % Tempo sauber.
- Die Heute-Ansicht öffnet einen Song mit dem zuletzt gesetzten Loop und Tempo.
- Nach dem ersten Laden funktioniert die App offline.

## Nicht im MVP
- Abschnitte mit Status und Tempo, Tempo-Trainer, Verketten von Abschnitten
- Kalender, Timeline, Dashboard
- Fußschalter, Fokusmodus
- Bearbeiten von Tabs (neue Tabs entstehen weiter in TuxGuitar)
- MusicXML, alphaTex (PDFs und Fotos sind inzwischen umgesetzt, siehe unten)
- Mobilgeräte (Firefox und Desktop-Safari sind inzwischen umgesetzt, Hosting, Impressum und Datenschutz auch)
- Werbung

## Stufe 2 (in Arbeit)
- [x] Tempo-Trainer: Start-/Zieltempo, Schritt, Wiederholungen je Stufe; Einstellungen je Song in `library.json` (`trainer`)
- [x] Verlauf: Kalender (Minuten pro Tag), Streak, Woche/Monat/Gesamt, Sessions je Tag
- [x] Abschnitte: benannte Taktbereiche mit Status (new/learning/mastered), Zieltempo und automatisch erfasstem Bestwert, Import von GP-Markern, Verketten per Shift-Klick; Today schlägt den nächsten Abschnitt vor (`sections` je Song in `library.json`)
- [x] Timeline/Dashboard über längere Zeiträume: History mit zwei Reitern und Zeitraum-Filter (4 Wochen bis 12 Monate). „Overview“: Minuten pro Woche, Zeit pro Song, Status der Bibliothek, zuletzt gemeistert. „Songs“: Zeitleiste je Song mit Status-Phasen und Sessions, Warnung nach 14 Tagen ohne Übung; aufklappbar mit Tempo-Verlauf und Stand der Abschnitte (`statusLog` je Song in `library.json`)
- [x] Look and Feel: Themes mit eigenem Charakter, umschaltbar in der Kopfleiste (Amp als Standard, Manuscript, Studio; Spruce wieder entfernt)
- [x] Loop-Pause: wählbar keine / 1 / 2 / 4 Takte Stille zwischen zwei Loop-Durchläufen (Takt und Tempo des Loop-Anfangs); gilt pro Gerät (localStorage), die Pause zählt als Übungszeit; mit Metronom oder Einzähler klickt es in der Pause im Takt des Loop-Anfangs weiter (der Einzähler entfällt dann beim Neustart)
- [x] Mute/Solo je Spur über „Mix“ neben der Spurauswahl, mit „Play along“ (gezeigte Spur stumm) und „Only this track“; gespeichert je Song (`mix` in `library.json`)
- [x] Übungs-Timer im Tab-Player (Kopfzeile, Taste `T`): Er zählt automatisch bei laufender Wiedergabe und lässt sich von Hand starten, damit auch Üben ohne Play zählt. Von Hand gezählte Zeit hat kein Tempo.
- [x] „✓ Clean“ (Taste `C`, rechts in der Abschnittsleiste): Du bestätigst selbst, dass du den Loop bei diesem Tempo sauber gespielt hast. Er zählt für alle Abschnitte, die der Loop ganz abdeckt (`cleanTempo`, `cleanAt`), und für die Session (`cleanTempoPercent`). Nur bestätigte Tempi gelten als Bestwert und für „Ziel erreicht“. Abgespielte Durchläufe merken sich weiter `lastTempo`, gelten aber nicht als Leistung. Das alte automatische `bestTempo` wird beim Einlesen verworfen.

## Noten ohne Player (PDFs und Fotos)
- [x] PDFs und Fotos im Ordner werden mit eingelesen und stehen in der Bibliothek neben den Tabs (Typ-Label, Filter All / Tabs / Sheet music). Titel aus dem Dateinamen.
- [x] Ansicht „Notenständer“ (zwei Seiten nebeneinander, bei schmalem Fenster eine) oder „Scrollen“ (alle Seiten untereinander); Zoom: Seite einpassen, Breite einpassen oder 50–300 %, größere Seiten werden gescrollt. Ansicht und Zoom gelten je PDF.
- [x] Blättern mit ← → / Bild auf/ab (Fußschalter) oder Klick auf die Seite; die zuletzt gezeigte Seite ist die „nächste Stelle“ für Today.
- [x] Übungszeit per Start/Pause-Timer (Leertaste); ab 1 Minute wird eine Session gespeichert (ohne Tempo).
- [x] Metronom (Taste `M`): BPM 30–250, Schläge pro Takt mit Betonung der Eins (oder ohne Betonung), Tap-Tempo; Einstellungen je Stück (`metronome` in `library.json`). Einschalten startet auch den Übungs-Timer.
- [x] Fotos: eine Seite, Drehung aus den EXIF-Daten; „Clean up“ macht das Bild grau und kontrastreicher (Papier wird weiß), gespeichert in `pdfView.clean`.
- [x] Ein Ordner, der nur Fotos enthält, ist ein Stück: Titel = Ordnername, Seiten = Fotos sortiert nach Dateiname (Zahlen numerisch). Schlüssel in library.json ist der Ordnerpfad mit `/` am Ende. Fotos neben PDFs/Tabs bleiben einzelne Einträge; PDFs und Tabs sind immer einzeln.
- [x] Neue Einträge bekommen die Ordnernamen ihres Pfads als Tags (z. B. `Klassik/Tarrega/Lagrima.gp5` → Klassik, Tarrega). Bestehende Tags werden nicht verändert.
- Darstellung mit pdf.js (Apache-2.0), inkl. Decoder für eingescannte Noten (JBIG2, JPEG 2000); alles offline gecacht.

## Nächste Schritte (ab 6. Dezember 2026)
1. [x] **Startseite mit Reitern** „Why Riff ’n’ Griff“, „Guide“ und „Imprint“ (auch in der App über den „?“-Link, Routen `#/why`, `#/guide`, `#/imprint`, `#/privacy`).
   - Links eine Seitenleiste mit Logo und „Ordner öffnen“. Ab 1200 px Fensterbreite ist sie offen, darunter zu einer schmalen Spalte eingeklappt; aufgeklappt liegt sie dann über dem Inhalt.
   - **Why:** Feature-Tour (Screenshots zum Durchwischen, beginnend mit dem Player), vier Vorteile, Vergleich mit typischen Tab-Seiten.
   - **Guide:** empfohlene Ordnerstruktur, was getrackt wird, wie man übt.
   - **Screenshots** erzeugt `scripts/screenshots.py` (Playwright) mit der Demo-Bibliothek aus `scripts/demo-library.mjs`: nur gemeinfreie oder selbst geschriebene Stücke.
2. [x] **Impressum und Datenschutz:** Privates, nicht-kommerzielles Projekt unter Pseudonym ohne Anschrift (am 7.12.2026 bestätigt, siehe Entscheidungen). Kontakt `info@riffgriff.com` (Cloudflare Email Routing). Datenschutzerklärung als eigener Reiter (`#/privacy`). Lizenzhinweise der Drittanbieter: Abschnitt „Licenses“ und `licenses.txt`.
3. [x] **Hosting:** Cloudflare Pages unter https://riffgriff.com. Deploy-Job in `.github/workflows/ci.yml`, Header in `public/_headers`.
4. [x] **Lizenz:** AGPL-3.0-or-later, das Repo ist öffentlich. Keine Beiträge von außen vorerst.
5. [x] **Erster Eindruck:** Handy-Layout der Startseite (eine Spalte unter 700 px), freundlicher Hinweis mit „Link kopieren“ für Browser ohne Ordnerzugriff; Demo-Bibliothek mit einem gemeinfreien Noten-PDF (Petzold, Menuett in G) und Notenständer-Folie in der Tour.
6. [x] **Spenden:** Ko-fi-Link (ko-fi.com/dymi42) auf Why-Seite, im Impressum, als ♥ in der Kopfleiste und als Sponsor-Button im Repo; ohne Gegenleistung, ohne Werbung.
7. [x] **Bei Cloudflare (Handarbeit, nicht im Repo):** Weiterleitung www.riffgriff.com → riffgriff.com eingerichtet. Web Analytics (Skript) bleibt aus; Besucherzahlen unter *Workers & Pages → riffgriff → Metrics*. Wer es doch einschaltet, muss die Datenschutzerklärung anpassen.
8. [x] **Sprachumschaltung Englisch/Deutsch:** alle Texte der App und der Info-Seiten (Anleitung, Impressum, Datenschutz) auf Deutsch; Status heißen Merkliste · In Arbeit · Sitzt · Auffrischen. Erste Wahl nach Browsersprache, Umschalter EN/DE neben dem Design, gespeichert in Local Storage (`riffgriff.lang`).

## Planung: Today als Übungsplaner (umgesetzt, Layout B „Überblick oben“)
- [x] **Beobachtung des Tages** (25. Dezember 2026, Variante A „Eine Zeile“) statt Tagesziel, Wochenzielen und Stimmung, die im Alltag ungenutzt blieben: höchstens ein Satz über dem Plan, einmal am Tag gewählt (Fortschritt vor Vergessenem vor Verteilung), zwei Wochen ohne Wiederholung, kein Vorwurf, an manchen Tagen nichts.
- [x] **Geöffnete Songs:** Viele spielen aus dem offenen Tab, ohne den Player zu starten. Darum vermerkt die App je Song die Tage, an denen er mindestens zwei Minuten offen war. Das zählt nie als Übungszeit, verhindert aber falsche Aussagen wie „lange nicht gespielt“.
- [x] **Tagesplan** als Checkliste. Er startet aus einer **Routine** oder aus Vorschlägen („Suggestions“: Learning- und Refresh-Songs am nächsten offenen Abschnitt, am längsten nicht gespielte zuerst, bis zu vier). Einträge: Stück, optional Abschnitt, Notiz (z. B. Warm-up) und **Richtzeit**.
- [x] **Mehrere Routinen wie Playlists** (25. Dezember 2026): Reiter über dem Plan, „+ Neu“ auch direkt aus einem Tag; umbenennen, duplizieren, verschieben, löschen, an heute anhängen. Änderungen am heutigen Plan lassen die Routine unberührt, bis man sie übernimmt. **Song-Auswahl** nach Tags (✓/✕), Status, Suche und „lange nicht geübt“: am Computer zwei Spalten mit Sortieren per Ziehen, am Handy anhaken und gesammelt hinzufügen.
- [x] **Auftritt vorbereiten** (25. Dezember 2026, Ansicht A „Nur der Fokus“): Eine Routine bekommt einen Termin. Bestandsaufnahme (Sitzt / Stellen haken / insgesamt unsicher / große Baustelle), dann immer ein Fokus-Song und ein Song zum Warmhalten, der Rest eingeklappt. Fertig nach zwei selbst bestätigten Durchläufen an zwei Tagen; danach feilen oder weiter. Lagemeldung mit geschätzten Übungstagen, bei Engpass Vorschlag für die Reserve; Generalprobe mit der ganzen Setlist an den letzten Tagen, wählbar oder ganz weglassen (Standard 2 Tage), nie vor der Bestandsaufnahme.
- [x] **Richtzeit:** Ist sie im Player erreicht, kommt ein Hinweis „Next ▶ / Stay a bit“. Weitergeschaltet wird nie von selbst. Links aus dem Plan tragen `?plan=<id>`.
- Gespeichert in `library.json` unter `plan`: `routines` (ID → Name und Einträge), `current`, `days` (je Tag `items`, `source`, `done`), `observed` (Tag → Beobachtung). Dazu je Song `opened` (Tage) und oben `openedSince`. Ziele und Stimmungen älterer Versionen bleiben unbenutzt in der Datei.

## Noteneditor (ab 11. Dezember 2026)
Anlass: Fotos alter Notenbücher werden mit einem LLM zu GP-Dateien; einzelne Noten sind danach falsch erkannt.
TuxGuitar ist dafür zu umständlich (vor allem mehrere Notenlängen über Stimme 1/2). Entschieden nach drei Runden
Varianten (Artifact „Tab-Editor: Stimmen und Notenlängen“): ein allgemeiner Noteneditor (G), Vergleich mit dem
Foto (H) und Takt-für-Takt-Prüfen (I, Leiste über den Noten) nur zuschaltbar. Ein PR pro Stufe.

- **Stufe G (umgesetzt):** Route `#/edit/<pfad>`, Knopf „Bearbeiten“ im Song (nur Computer). Eine Spur, Noten,
  Noten + Tabs oder Tabs. Note oder Pause anklicken (auch Stimme 2) oder mit ←/→ wandern; ↑/↓ eine Stufe in der
  Tonart, Shift ↑/↓ Halbton, A–G (H) setzt den Ton, 1–5 Ganze bis 16tel, `.` Punkt, Entf löscht (Note → Pause →
  weg), Einfg fügt eine Pause ein, Strg+Z/Y, Strg+S. Saite und Bund wählt die App (die bisherige Saite, wenn möglich).
  Takte, die nicht aufgehen, stehen in der Seitenleiste mit Sprung dorthin.
- **Noten eingeben** (Knopf „✎ Noten eingeben“, Taste N): Länge wählen, A–H tippen oder ins Notensystem klicken
  (eine Vorschau-Note zeigt Tonhöhe und Stelle) schreibt eine neue Note: eine Pause an der Stelle wird gefüllt
  (der Rest bleibt Pause), sonst wird eingefügt. Shift + Buchstabe legt einen Ton zum Akkord dazu. Esc beendet.
  Ohne Eingabemodus ändert ein Buchstabe die ausgewählte Note (Korrigieren). Ist der Takt voll, geht es im nächsten
  Takt weiter, wenn der mit einer Pause beginnt; am Ende des vollen letzten Takts kommt ein neuer leerer Takt dazu.
  Sonst wird eingefügt, und ein zu langer Takt bleibt ein Hinweis.
- **Speichern:** alphaTab schreibt nur Guitar Pro 7. Eine `.gp` wird überschrieben, das Original vorher einmal nach
  `.riffgriff/originals/<pfad>` kopiert; `.gp3/.gp4/.gp5/.gpx` werden als `.gp` daneben gespeichert (Original
  bleibt). Firefox, Safari und die Demo laden die `.gp` herunter.
- **Stufe H (umgesetzt):** „Original“ (Knopf im Kopf, Taste O): ein oder mehrere Fotos oder PDFs aus der Bibliothek,
  in Lesereihenfolge angehakt, links neben den Noten als eine Folge von Seiten; pro Song gemerkt (`original`: Pfade,
  Seite, Zoom). Zuerst die Fotoordner: Ordner, deren Name mit einem
  Punkt beginnt (z. B. `.fotos`), bleiben aus der Bibliothek raus und erscheinen nur hier als aufklappbarer Baum
  (oberste Ebene offen, „Alle“/„Keine“ pro Ordner, Suche); gemerkt wird ihr Pfad in library.json, also auf allen
  Geräten. Dann die Noten der Bibliothek (Vorschläge: gleicher Ordner, dann gemeinsame Wörter im Titel). Alternativ Fotos/PDFs von überall auf dem Rechner
  (Reihenfolge nach Dateiname): Chrome/Edge merken sie pro Gerät (Verweis im Browser, beim neuen Besuch fragt der
  Browser einmal nach; verschobene Dateien müssen neu gewählt werden), andere Browser nur für den Besuch. Die Seitenleiste rechts lässt sich wie im Player zu einer Leiste einklappen. Blättern (Bild ↑/↓), Zoom
  (−/+, Strg + Mausrad), Ziehen verschiebt; die Breite lässt sich am Rand ziehen (pro Gerät). „Aufhellen“ wie in der
  Notenansicht (Graustufen, mehr Kontrast), pro Gerät gemerkt.
- **Wechsel mitten im Stück (umgesetzt):** Im Abschnitt „Takt n“ (ab Takt 2, ein Takt ausgewählt) stehen Taktart,
  Tempo und Tonart „Ab Takt n“; eine Änderung gilt bis zum nächsten Wechsel. Werte, die dieser Takt ändert, sind
  hervorgehoben und haben ✕ (weiter wie im Takt davor). Ein Tempo gleich dem bisherigen ist kein Wechsel. Leere Takte
  bekommen passende Pausen (6/8, 9/8, 12/8: punktierte Viertel), Takte mit Noten bleiben und zeigen sich unter „Takte“.
- **Notengröße:** − / + rechts in der Werkzeugleiste, Tasten + und −, Strg + Mausrad über den Noten; pro Gerät gemerkt.
- **Stufe I (umgesetzt):** „Takte prüfen“ (Knopf im Kopf, Taste K): Leiste über den Noten mit einem Kästchen pro
  Takt (geprüft, geht nicht auf, aktuell; Klick springt hin), Fortschritt „n von m Takten geprüft“. „Takt stimmt“
  (Enter) hakt den Takt ab und springt zum nächsten ungeprüften; Shift + Enter nimmt den Haken weg. „Nächster
  ungeprüfter“, „Nächster Takt, der nicht aufgeht“. In den Noten: Rahmen um den aktuellen Takt, ✓ an geprüften.
  Gespeichert pro Song (`checkedBars`). Offen: Takte einfügen/löschen verschiebt die Haken noch nicht mit.
- **Neues Stück (#91, umgesetzt):** „+ Neu“ in der Bibliothek (nur Computer) öffnet ein kleines Popover: Titel,
  Instrument (Gitarre, Bass, „Zuletzt: …“ = die Einstellungen des letzten neuen Stücks, pro Gerät), Ordner. Angelegt
  wird `<Titel>.gp` (belegter Name: „<Titel> 2.gp“) mit 4/4, Tempo 100 und 8 leeren Takten, dann öffnet der Editor.
  Wo die App nicht schreiben darf (Firefox, Safari, Demo), lebt die Datei nur im Tab; Speichern lädt sie herunter.
  Im Editor: Abschnitt „Stück“ in der Seitenleiste (bei einem Stück ohne Noten offen, sonst eingeklappt) mit Titel,
  Interpret, Instrument, Stimmung (Vorlagen; Töne bleiben, Saite und Bund werden neu gesetzt, passt eine Note nicht,
  ändert sich nichts), Kapo (die Tab bleibt), Tonart, Taktart (leere Takte werden neu mit Pausen gefüllt) und Tempo.
  Alles gilt ab Takt 1 bis zum ersten Wechsel. Titel und Interpret gehen beim
  Speichern in die Bibliothek, wenn sie dort nicht eigens geändert wurden. Neue Stücke bekommen keine Originalkopie.
- **Hammer-on / Pull-off (#92, umgesetzt):** Ein Bindebogen zwischen zwei Noten auf derselben Saite wird in der Tab
  zu „H“ (aufwärts) bzw. „P“ (abwärts) und so abgespielt; Bogen weg = H/P weg; wechselt eine Note die Saite, fällt
  das H/P weg, der Bindebogen bleibt.
- Später: Note in die andere Stimme verschieben, Bindebögen, Fingersätze, Wiedergabe im Editor, Tab-Eingabe (Konzept B
  „Länge pro Note“).

## Spätere Stufen
2. Abschnitte (benannte Taktbereiche mit Status und erreichtem Tempo), Tempo-Trainer, Verketten, Kalender und Timeline
3. Weitere Formate, evtl. weitere Browser über IndexedDB plus Export

## Backlog (Ideen, noch nicht eingeplant)
- **Verwaiste Einträge neu zuordnen:** Einträge in library.json, deren Datei umbenannt oder verschoben wurde, einer neuen Datei zuordnen (Abschnitte, Sessions und Notizen bleiben erhalten). Bis dahin: nur anzeigen und löschen.
- **Mehrere Ordner:** Mehrere Tab-Ordner gleichzeitig einbinden, zum Beispiel getrennt nach Gitarre und Klassik. Unterordner werden heute schon rekursiv eingelesen.
- **Noten zu GP4 umwandeln:** Fotos oder PDFs von Notenblättern in Guitar-Pro-Dateien umwandeln lassen, auf denen man direkt üben kann. Das hat mit Claude schon manuell funktioniert. Es bräuchte einen KI-Dienst, etwa die Claude API mit eigenem Schlüssel. Das widerspricht der Leitplanke „nichts wird hochgeladen“ und ginge daher nur als ausdrückliches Opt-in.

## Offene Fragen
- „Transkribieren“: Tabs eintippen oder aus Aufnahmen heraushören? (nach dem MVP)
- Spenden: ob es ein kleines Dankeschön-Feature gibt (für alle, nicht nur für Spender)

## Inspiration
Songsterr (Loops, Tempo), TuxGuitar, It's MyTabs, TabEngine, tabplayer

## Regel fürs Repo
Keine geschützten Tabs oder PDFs einchecken. Testdaten nur selbst geschrieben oder gemeinfrei.
