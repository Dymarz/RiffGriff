# Riff ’n’ Griff

**Your own tabs and sheet music, with a clear plan for learning them.**
Free, open source, no account, no tracking. Runs in your browser: **https://riffgriff.com**

| The app in 1 minute | New: the tab editor |
|---|---|
| [![Watch the 1-minute video](.github/readme-video.jpg)](https://www.youtube.com/watch?v=_8rHnhkikzI) | [![Watch the video about the tab editor](.github/readme-video-editor.jpg)](https://www.youtube.com/watch?v=PqTkVI8iEug) |

▶ On YouTube: [The app](https://www.youtube.com/watch?v=_8rHnhkikzI) · [The tab editor](https://www.youtube.com/watch?v=PqTkVI8iEug) · [Short](https://www.youtube.com/shorts/AKXNaoDLbDs) · [Channel](https://www.youtube.com/@RiffnGriff)

Tab sites give you songs. What they don’t give you is an overview: which pieces you are working on, which parts
already sit, how fast you can play them and when you last practiced. Riff ’n’ Griff brings no tabs of its own. It
takes the Guitar Pro files, PDFs and photos of sheet music you already have and puts your practice in order.

## Features

- **Your files:** Guitar Pro (.gp3, .gp4, .gp5, .gpx, .gp), PDFs and photos of sheet music, straight from a folder
  on your computer or phone; subfolders become tags
- **Practice:** play along, loop any bars, tempo from 25 %, metronome, count-in, and a tempo trainer that speeds
  the loop up step by step
- **Sections:** split a song into intro, verse, solo …, each with the tempo you confirmed as clean (✓ Clean)
- **Notation or tab:** both, only notation or only tab; a focus mode that hides everything but the score
- **Edit (on a computer):** fix a tab in notation and tab with the photo or PDF of the original beside it, tick off
  the bars you checked and find the ones that don't add up; or write your own tab from scratch. Saves into your
  folder as Guitar Pro 7 and keeps the original
- **Plan:** a status for every song, routines like playlists, a plan from the songs you are learning, and gig preparation
- **Analysis:** every minute in a practice calendar, every song with its status and tempo over time
- **Sheet music:** music stand with two pages, page turns by key or foot pedal, a metronome with accents
- **Phone:** the same app laid out for one hand
- **Yours:** no account, no upload, no ads; works offline (PWA); English and German

| | |
|---|---|
| ![A song with its sections](public/screenshots/song-sections.webp) | ![Plan](public/screenshots/today.webp) |
| ![Practice history](public/screenshots/analysis.webp) | ![On your phone](public/screenshots/phones.webp) |

## Where your data lives

Your tabs never leave your device. In Chrome and Edge (computer and Android) the app reads your folder directly
and keeps its own data in a `library.json` inside it. Firefox and Safari on a computer pick the folder on each
visit and keep that data in the browser. iPhone and iPad can’t open a folder in the browser, so there you can try
the built-in demo. Visitor numbers come only from the host’s aggregated statistics; there is no tracking script.

## Support

Riff ’n’ Griff is free and stays free. Bug reports and ideas are welcome as
[issues](https://github.com/Dymarz/RiffGriff/issues). If it helps your practice, you can chip in on
[Ko-fi](https://ko-fi.com/dymi42).

---

*Below: notes for development, in German.*

## Entwicklung
Details und Planung: [SPEC.md](SPEC.md).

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
- Gitarren aus der Soundfont *GeneralUser GS* 2.0.3 (S. Christian Collins) – GeneralUser GS License v2.0; zugeschnitten mit `scripts/soundfont/guitar_packs.py`, Lizenz in `public/guitars/LICENSE.txt`
- Metronom-Klänge aus dem Schlagzeug von *GeneralUser GS* 2.0.3 – gleiche Lizenz; zugeschnitten mit `scripts/soundfont/click_pack.py` und `click_wavs.mjs`, Lizenz in `public/sounds/LICENSE.txt`
- Notenschrift *Bravura* – SIL OFL 1.1
- Schriften der Themes (Young Serif, Figtree, Oswald, Barlow, Alegreya Sans – SIL OFL 1.1; Yellowtail – Apache-2.0), lokal ausgeliefert, siehe `src/assets/fonts/README.md`

## Lizenz
Riff ’n’ Griff steht unter der [GNU Affero General Public License v3.0](LICENSE) oder einer späteren Version.
Beiträge von außen (Pull Requests) nehme ich derzeit nicht an; Hinweise und Fehlermeldungen gern als Issue.

## Regel fürs Repo
Keine geschützten Tabs oder PDFs einchecken. Testdaten nur selbst geschrieben oder gemeinfrei
(`.gitignore` schließt GP-Dateien und `library.json` aus).
