# CLAUDE.md

RiffGriff: static PWA (no backend) to organize your own Guitar Pro tabs and practice with them.
Scope, data model and open questions: see [SPEC.md](SPEC.md). Read it before larger changes.

## Keep this file current
Whenever you learn something new about working in this repo (a workflow, a pitfall, a convention, a
command that doesn't work as expected), add it here or correct what's outdated. Keep it short.

## Commands
```bash
npm run dev        # dev server, http://localhost:5173
npm test           # Vitest unit tests
npm run build      # tsc --noEmit + vite build (incl. service worker)
npm run preview    # serve dist/ on :4173
```

## Git workflow
- Never work on `main`. Do all work on a separate branch (e.g. `feature/…`, `fix/…`) and bring it into
  `main` only via pull request.
- Before starting new work, check the current branch; create a new branch from an up-to-date `main` if
  needed.

## CI / deployment
- `.github/workflows/ci.yml` runs `npm ci`, tests and build on every PR and push to `main`, and uploads
  `dist/` as artifact `site`.
- The repo is private, so GitHub Pages is not an option. The `deploy` job is a disabled placeholder
  (runs only on `main` with repo variable `DEPLOY_ENABLED=true`); fill in the chosen host's deploy step.
- The app may be served from a sub-path: keep `base: './'` and build asset URLs relative to
  `document.baseURI`, never from `/`. To check a sub-path locally, copy `dist/` to `<dir>/RiffGriff/`
  and serve `<dir>` with `python3 -m http.server`.

## Sandbox pitfalls (Linux sandbox, repo on a mounted Windows drive)
- No symlinks on this drive: npm is configured with `bin-links=false`, so `npm run …` and `.bin/` don't
  work in the sandbox. Run tools directly:
  `node node_modules/vite/bin/vite.js build`, `node node_modules/vitest/vitest.mjs run`,
  `node node_modules/typescript/bin/tsc --noEmit -p .`
- `node_modules` is shared with the user's Windows machine. **Never delete or reinstall it.** It holds
  Windows *and* Linux native binaries side by side (`@typescript/typescript-*`, `@rolldown/binding-*`,
  `lightningcss-*`). A plain `npm install <pkg>` prunes the other platform's binaries. If they're
  missing, add both variants in one call:
  `npm install --no-save --no-package-lock --force <linux-pkg>@<ver> <win-pkg>@<ver>`
- GitHub token in the sandbox: can push (incl. workflow files) and create PRs, but can't read Actions
  runs or PR checks (`gh run list` / `gh pr checks` return 403). Ask the user for the CI result.
- Browser testing: Chromium is at `/usr/bin/chromium`, Playwright (Python) works. `showDirectoryPicker`
  can't be automated: stub it via an init script that returns an OPFS directory
  (`navigator.storage.getDirectory()`), then write test files into it.

## Conventions
- UI text and code in English. SPEC.md and README.md are in German for now.
- Status values in library.json: `wishlist | learning | mastered | refresh`. Old German values are
  mapped in `parseLibrary`. Unknown fields in library.json must survive a save.
- Pure logic goes in `src/lib/` with Vitest tests (`library.ts`, `practice.ts`, `trainer.ts`, `history.ts`, `sections.ts`). DOM, file system and
  alphaTab stay in `fs.ts`, `store.ts`, `player.ts` and `src/views/`.
- State: Preact signals in `src/lib/store.ts`. Change the library only via `mutate()`; it writes
  library.json debounced.
- alphaTab: we do bar-snapped loop selection ourselves (`enablePlaybackRangeSelection: false`).
  Ranges are applied via `highlightPlaybackRange` + `applyPlaybackRangeFromHighlight`, which need the
  MIDI tick cache (after `midiLoaded`). With `isLooping`, `playerFinished` fires at the end of every
  loop repetition (the tempo trainer counts these via `TabPlayer.loopCount`; sections are credited the
  same way). Score markers are `masterBar.section` (`text`, `marker`).
- Routes are hash-based: `#/song/<encodeURIComponent(path)>?section=<id>`. The path is encoded, so a
  literal `?` always starts the query. The Vite plugin copies fonts and the soundfont into `public/`
  (gitignored).
- Verify changes with tests **and** a browser run; for UI changes look at screenshots.
- Charts/heatmaps follow the dataviz skill: one-hue sequential ramp, fixed buckets, and every text/fill
  pair checked for >= 4.5:1 contrast (calendar ramp in `styles.css`, `.level-0` … `.level-4`).

## Repo rules
- Never commit copyrighted tabs or PDFs. Test data must be self-written or public domain.
  `.gitignore` excludes GP files and library.json.
- Commit, push or open PRs only when the user asks.
