# Riff ’n’ Griff

(Repository: RiffGriff)

Eigene Guitar-Pro-Tabs ablegen, organisieren und damit üben – als statische Web-App, die komplett lokal läuft.

**Online:** https://riffgriff.com
Details und Planung: [SPEC.md](SPEC.md).

## Funktionen (MVP)
- **Ordner öffnen:** Guitar-Pro-Dateien (.gp3, .gp4, .gp5, .gpx, .gp) PDFs und Fotos von Noten inkl. Unterordner (ein Ordner nur mit Fotos = ein Stück mit mehreren Seiten; Ordnernamen werden zu Tags)
- **Library:** Suche, Filter nach Dateityp (Tabs / Noten), Status und Tag, Tags ausblenden (NOT-Filter), Tags, Herkunft, Notizen
- **Noten (PDF/Foto):** Notenständer mit zwei Seiten oder Scrollen, Zoom, Blättern per Taste oder Fußschalter, Übungs-Timer
- **Player:** Tab und Noten, Loop über Takte (ziehen, Shift-Klick, Eingabefelder), Tempo 25–150 %, Metronom, Einzähler
- **Plan** (Reiter, früher „Today“): Songs mit Status „Learning“ und „Needs refresh“, am längsten nicht geübte zuerst; Klick springt zur letzten Stelle
- **Abschnitte:** Songs in Teile wie Intro oder Solo gliedern, je Abschnitt Status, Zieltempo und erreichtes Tempo; per Klick loopen, mit Shift verketten
- **Tempo-Trainer:** spielt den Loop und erhöht das Tempo schrittweise (Start, Ziel, Schritt, Wiederholungen je Stufe)
- **History:** Streak, Woche/Monat/Gesamt; Reiter „Overview“ (Minuten pro Woche, Zeit pro Song, Status der Bibliothek, Monatskalender mit Sessions je Tag) und „Songs“ (Zeitleiste je Song mit Status-Phasen, Warnung bei liegengebliebenen Songs, aufklappbarer Tempo-Verlauf); Zeitraum 4 Wochen bis 12 Monate
- **Protokoll:** Die Spielzeit wird automatisch gemessen; ab 1 Minute Wiedergabe wird eine Session gespeichert
- **Themes:** Amp (Standard, Röhrenverstärker), Manuscript (Notenpapier), Studio (schlicht dunkel); Umschalter in der Kopfleiste, Wahl gilt pro Gerät
- **Sprache:** Englisch oder Deutsch, beim ersten Besuch nach Browsersprache; Umschalter in der Kopfleiste und auf der Startseite
- **Startseite** mit Feature-Tour, Anleitung und Impressum (auch in der App über „?“)
- **Offline nutzbar** (PWA)

Alle Daten liegen in einer `library.json` im gewählten Tab-Ordner. Es wird nichts hochgeladen.

**Browser:** Chrome oder Edge am Desktop, da die File System Access API benötigt wird.

## Entwicklung
Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev        # Dev-Server auf http://localhost:5173
npm test           # Unit-Tests (Vitest)
npm run build      # Typprüfung + Produktions-Build nach dist/
npm run preview    # Build lokal ansehen (inkl. Service Worker)
```

Screenshots für Startseite und Anleitung neu erzeugen (bei laufendem `npm run preview`, braucht [uv](https://docs.astral.sh/uv/)):

```bash
uv run --with playwright --with pillow scripts/screenshots.py
```

Aufbau:
- `src/lib/library.ts` – Datenmodell und Logik für `library.json` (rein, getestet)
- `src/lib/practice.ts` – Messung der Übungszeit (getestet)
- `src/lib/player.ts` – alphaTab-Wrapper: Takt-Loops, Tempo, Spuren
- `src/lib/plan.ts`, `src/lib/plandata.ts` – Tagesplan und Wochenziele; `plandata.ts` ist nur das Datenformat (getestet)
- `src/lib/sources/` – Ordnerquellen, Liste in `index.ts`: `handle.ts` (Chrome, Edge), `browser.ts` (Firefox, Safari), gemeinsame Schnittstelle in `folder.ts`
- `src/lib/store.ts`, `src/lib/saver.ts` – App-Zustand, verzögertes Speichern
- `src/lib/dialogs.ts` – Dateidialoge und Download
- `src/lib/router.ts`, `src/lib/toast.ts` – Routen (Hash-URLs) und Hinweis unten (getestet)
- `src/views/` – Start, Heute, Bibliothek, Stück; Teile großer Ansichten in `song/`, `library/`, `today/`
- `src/styles.css` – Grundstil, je Bereich eine Datei in `src/styles/`; Themes in `src/themes/`

## Arbeitsweise
Auf `main` wird nicht direkt gearbeitet: Änderungen entstehen in einem eigenen Branch und kommen per Pull Request rein.

## CI und Deployment
`.github/workflows/ci.yml` testet und baut jeden Pull Request und jeden Push auf `main`. Der fertige Build liegt als
Artefakt `site` am Workflow-Lauf. Pushes auf `main` gehen per `wrangler` zu Cloudflare Pages (Projekt `riffgriff`,
Domain riffgriff.com), sobald die Repo-Variable `DEPLOY_ENABLED=true` und die Secrets `CLOUDFLARE_API_TOKEN` und
`CLOUDFLARE_ACCOUNT_ID` gesetzt sind.

## Drittanbieter
- [alphaTab](https://alphatab.net) – MPL-2.0
- [pdf.js](https://mozilla.github.io/pdf.js/) – Apache-2.0 (inkl. Standardschriften Foxit/Liberation und Decoder JBIG2/OpenJPEG/QCMS, Lizenzen in `public/pdfjs/` nach dem Build)
- Soundfont *Sonivox* (mit alphaTab ausgeliefert) – Apache-2.0
- Notenschrift *Bravura* – SIL OFL 1.1
- Schriften der Themes (Young Serif, Figtree, Oswald, Barlow, Alegreya Sans – SIL OFL 1.1; Yellowtail – Apache-2.0), lokal ausgeliefert, siehe `src/assets/fonts/README.md`

## Lizenz
Riff ’n’ Griff steht unter der [GNU Affero General Public License v3.0](LICENSE) oder einer späteren Version.
Beiträge von außen (Pull Requests) nehme ich derzeit nicht an; Hinweise und Fehlermeldungen gern als Issue.

## Regel fürs Repo
Keine geschützten Tabs oder PDFs einchecken. Testdaten nur selbst geschrieben oder gemeinfrei
(`.gitignore` schließt GP-Dateien und `library.json` aus).
