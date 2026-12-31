# CLAUDE.md

Riff ’n’ Griff (repo: RiffGriff): static PWA (no backend) to organize your own Guitar Pro tabs and practice with them.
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
- Chained PRs (each branch built on the previous one): squash merging breaks the chain (a file created in
  PR 1 and changed in PR 2 conflicts add/add). Merge them in order with "Create a merge commit" or
  "Rebase and merge", or merge the last one with a merge commit (GitHub then marks the earlier ones as merged).
  If they get squashed anyway, rebase the next branch onto main before merging it.
  GitHub retargets PR 2 to `main` only once PR 1's branch is deleted. Merging PR 2 right after PR 1 (base not
  switched yet) lands it in PR 1's branch, not in `main` (happened with #52): check the base before merging,
  or open a follow-up PR from PR 1's branch to `main`.

## CI / deployment
- `.github/workflows/ci.yml` runs `npm ci`, tests and build on every PR and push to `main`, and uploads
  `dist/` as artifact `site`.
- Deploy: pushes to `main` go to Cloudflare Pages (project `riffgriff`, domain riffgriff.com) via
  `wrangler pages deploy` in the `deploy` job. It runs only with repo variable `DEPLOY_ENABLED=true` and
  secrets `CLOUDFLARE_API_TOKEN` (Pages: Edit) and `CLOUDFLARE_ACCOUNT_ID`. Live at https://riffgriff.com
  (also riffgriff.pages.dev, which `public/_headers` marks noindex). `wrangler pages project create` failed
  on the new account (API error 8000000); the project was created once by hand in the dashboard (Direct
  Upload). Response headers (security, caching of `sw.js` and `assets/`) live in `public/_headers`.
- CSP (in `public/_headers`): `style-src 'unsafe-inline'` is needed (alphaTab sets inline styles),
  `'wasm-unsafe-eval'` for pdf.js decoders of scanned PDFs (JBIG2/JPEG 2000), `blob:` for photos and the
  library.json download. A new external origin (CDN, font, API such as a cloud connector) must be added
  there, or it is blocked in production while `vite dev` still works.
- Mail: `info@riffgriff.com` is Cloudflare Email Routing (forwarding only, set up in the dashboard).
  In the app the address is assembled at runtime (`CONTACT` in Info.tsx), never written out in the HTML.
- Privacy policy (`PrivacyPage`, Info.tsx) must match reality: anything new that sends data elsewhere
  (scripts, fonts, analytics, embeds) needs a paragraph there and a new "As of" date. Visitor numbers come
  only from Cloudflare's aggregated Pages metrics; no tracking script.
- Absolute URLs to riffgriff.com belong only in crawler metadata (`canonical`, Open Graph in index.html).
  App links and assets stay relative.
- Search engines / link previews: index.html has the title, description, Open Graph tags, JSON-LD
  (`WebApplication`) and a static intro inside `#app` (crawlers without JS read it; `main.tsx` clears it before
  `render`). Keep that intro in step with the Why page texts. `public/robots.txt` + `sitemap.xml` list only `/`
  (hash routes aren't indexed separately). `og-image.jpg` and the PNG icons (apple-touch, manifest 192/512) are
  rendered by `scripts/social/social_images.py` (`og_card.html`); rerun after changing icon.svg or the song screenshot.
- The app may be served from a sub-path: keep `base: './'` and build asset URLs relative to
  `document.baseURI`, never from `/`. To check a sub-path locally, copy `dist/` to `<dir>/RiffGriff/`
  and serve `<dir>` with `python3 -m http.server`.

## Sandbox pitfalls (Linux sandbox, repo on a mounted Windows drive)
- No symlinks on this drive: npm is configured with `bin-links=false`, so `npm run …` and `.bin/` don't
  work in the sandbox. Run tools directly:
  `node node_modules/vite/bin/vite.js build`, `node node_modules/vitest/vitest.mjs run`,
  `node node_modules/typescript/bin/tsc --noEmit -p .`
- `git stash` fails on this drive (`invalid object`); to build the old state use `git archive HEAD | tar x -C <dir>`.
- `node_modules` is shared with the user's Windows machine. **Never delete or reinstall it.** It holds
  Windows *and* Linux native binaries side by side (`@typescript/typescript-*`, `@rolldown/binding-*`,
  `lightningcss-*`). A plain `npm install <pkg>` prunes the other platform's binaries, and so does the
  user's `npm install` on Windows (e.g. after merging a new dependency): then tsc fails with
  "Unable to resolve @typescript/typescript-linux-x64". Get the versions with
  `node -p "require('./node_modules/typescript/package.json').version"` (same for `rolldown`,
  `lightningcss`) and add both variants of all three in one call:
  `npm install --no-save --no-package-lock --force <linux-pkg>@<ver> <win-pkg>@<ver> …`
- `git commit` sometimes prints `error: invalid object 040000 <hash> for '<dir>'` on this drive, yet the
  commit is complete. Verify with `git fsck --full` and `git show --stat HEAD`, don't redo the commit.
- No interactive `git add -p`. To commit only some hunks of a file, write `git diff -U0 <file>`, keep
  the header and the wanted hunks, and stage them with `git apply --cached --unidiff-zero <patch>`.
- GitHub token in the sandbox: can push (incl. workflow files) and create PRs, but can't read Actions
  runs or PR checks (`gh run list` / `gh pr checks` return 403). Ask the user for the CI result.
- Browser testing: Chromium is at `/usr/bin/chromium`, Playwright (Python) works. Firefox: install once with
  `uv run --with playwright playwright install firefox`, then `pw.firefox.launch()`; pick a folder there with
  `page.expect_file_chooser()` and `set_files(<dir>)` (real files on disk, e.g. from `scripts/demo-library.mjs`). `showDirectoryPicker`
  can't be automated: stub it via an init script that returns an OPFS directory
  (`navigator.storage.getDirectory()`), then write test files into it.
  Pick a theme before load with an init script: `localStorage.setItem('riffgriff.theme', '<id>')`; the
  language likewise with `riffgriff.lang` (`en`/`de`), or leave it unset and pass `locale="de-DE"` to the context.
- Playwright: after a key press or click, Preact re-renders asynchronously. Read state with an auto-waiting
  assertion (`expect(locator).to_have_attribute(...)`) or after a short wait, never with `get_attribute`
  right away: that gave a wrong "click on the score doesn't close popovers" finding once.
- Don't put `pkill -f <pattern>` in the same Bash call that also contains that pattern (e.g. the
  `vite.js preview` start command): it matches and kills its own shell (exit 144). Start and stop the
  preview server in separate calls.
- New npm dependencies: `npm install --package-lock-only <pkg>@<ver>` updates package.json and the lock
  without touching `node_modules`; then `npm pack <pkg>@<ver>` into a scratch folder and copy its
  `package/` to `node_modules/<pkg>` (that's how `pdfjs-dist` got in; its optional `@napi-rs/canvas`
  is only for Node and not needed).
- New fonts: don't `npm install` them (it touches `node_modules`). `npm pack @fontsource/<name>` into
  a scratch folder, copy the `latin-<weight>-normal.woff2` files to `src/assets/fonts/`, and add them
  to `src/themes/fonts.css` and the fonts README (license!).

## Conventions
- Code in English. SPEC.md is in German. README.md: the part for visitors (top, up to the line) is English and
  must match the app (features, browsers, privacy); the development notes below it stay German.
- UI texts: never hard-code them. English source in `src/i18n/en.tsx`, German in `src/i18n/de.tsx` (typed
  `Messages`, so tsc reports a missing German key). Read them with `t()` from `src/lib/i18n.ts`, usually
  `const L = t().<area>` inside a component (not module level, or a language switch won't re-render); `L`
  because `t`/`m` are common loop variables. Texts with numbers or markup are functions (may return JSX).
  Lib functions that return UI text (`statusLabel`, `formatRelativeDay`, `itemDetail`, `defaultGoalLabel`, …)
  call `t()` too; tests run in English (node env, no window), `lang.value = 'de'` switches in a test.
  Dates via `locale()`, never a fixed `'en-GB'`. German: "du", statuses Merkliste · In Arbeit · Sitzt ·
  Auffrischen, "✓ Sauber" for "✓ Clean". German Imprint and Privacy are separate components in `InfoDe.tsx`:
  change them together with the English ones in `Info.tsx`. The Guide (`GuidePage`: 3-step quick start, questions
  to open, keys on a computer only) takes all its texts from `guide` in en/de. Language: first visit
  from the browser (`detectLang`), then localStorage `riffgriff.lang`; `<html lang>` follows. German labels are
  longer: check the song control bar (must stay one line at 1440 px in every theme) and the top bar (fits at
  1024 px) after adding texts. Screenshots stay English (`screenshots.py` sets `riffgriff.lang`).
- Status values in library.json: `wishlist | learning | mastered | refresh`. Old German values are
  mapped in `parseLibrary` (also inside `statusLog`). Unknown fields in library.json must survive a save.
  Unknown *values* (a new status, section state, …) don't: an older app maps or drops them. So bump
  `LIBRARY_VERSION` for such a change; older apps then refuse the file (`NewerLibraryError`) instead of saving
  it back damaged. "Load library.json" uses `parseLibrary(…, { requireSongs: true })` and writes the old data
  to `Folder.writeBackup` (`library.backup.json` / IndexedDB `…:backup`) first.
- Naming: a library entry's id is a `LibraryKey` (library.ts): the file path relative to the folder, a photo
  folder's path ends in `/`; variables holding one are called `path`. A `FileRef` variable is a `file`, never
  `handle` (only a real `FileSystem*Handle` is one). "Folder" is the opened source (`Folder`, `openFolderHandle`,
  `closeFolder`); "directory" only appears in browser API types. A day is a `'YYYY-MM-DD'` key (`todayKey()`).
- No import cycles in `src/lib`: type-only imports are fine. That's why the plan's data format lives in
  `plandata.ts` (read by library.ts) and the planning logic in `plan.ts` (uses library.ts and re-exports
  plandata, so views import everything from `plan`).
- Pure logic goes in `src/lib/` with Vitest tests (`library.ts`, `practice.ts`, `trainer.ts`, `history.ts`, `sections.ts`, `mix.ts`, `metronome.ts`, `plan.ts`, `picker.ts`, `gig.ts`, `opened.ts`, `observation.ts`, `edit.ts`, `editkeys.ts`, `original.ts`, `barcheck.ts`, `bars.ts`, `barmap.ts`, `voices.ts`, `repeats.ts`, `tuplets.ts`, `ties.ts`, `newscore.ts`, `guitarpacks.ts`, `guitartone.ts`, `clickkit.ts`, `quickmeta.ts`). DOM, file system and
  alphaTab/pdf.js/Web Audio stay in `sources/`, `dialogs.ts`, `store.ts`, `player.ts`, `editor.ts`, `pdf.ts`, `sheet.ts`, `click.ts`, `tonepreview.ts` and `src/views/`.
- Big views keep their main component in `src/views/<View>.tsx` and their parts in a folder of the same name
  in lower case (`song/`, `library/`, `today/`); the library view's filter/sort/selection signals are in
  `library/state.ts`. Keep view files below ~300 lines; split by part of the screen, not by kind of code.
- Song view on a computer: `Controls` is the calm bar (stop joined to Play, loop bars and rest in
  `LoopMenu`, count-in in the metronome menu, trainer + metronome at the right end); track, mix, capo and guitar are
  in `SoundMenu` next to the title (`Controls` is the computer's bar only; a phone has `PhonePlayer`). The side
  panel (`song/SidePanel.tsx`) starts folded to a rail for songs without sections; key help is its "?" (key ?).
- Shared view code: `src/views/hooks.ts` has `useShortcuts` (single-key shortcuts; the rules — not in fields,
  not with Ctrl/Cmd/Alt, Space on a focused button presses the button — are `shortcutKey` in `lib/shortcuts.ts`,
  tested), `useDismiss` (close a popover on outside click / Escape) and `usePracticeTimer` (the visit's
  `PracticeTimer`, saved via `keepSession`). Library changes used by several views are in `lib/actions.ts`
  (`patchSong`, `setStatus`, `setSections`, `updatePlan`, `updatePlanUndoable`, `recordSessions`); don't export
  such helpers from view files. `updateSong` returns the same library when nothing changes, so no write happens.
- State: Preact signals in `src/lib/store.ts` (open folder, files, library, saving). The toast is `toast.ts`
  (`showToast`, `hideToast`), routes are `router.ts`; neither imports the store. Change the library only via `mutate()`; it writes
  library.json debounced. The write logic is `createSaver` (`saver.ts`, tested): "dirty" = the library is not
  the object last written successfully, so a failed write is retried (timer, Save button, leaving) without a
  new change. Practice views register their running session with `keepSession()`; the store saves it once a
  minute, on `pagehide`/hidden, and before closing the folder (which asks if a write still fails).
  Several tabs/windows/computers: every write reads library.json first (under `navigator.locks`); if it
  changed since this tab's last read/write (`stored`), `mergeLibrary` (merge.ts, three-way, sessions by
  song+date) merges instead of overwriting. After a write a `BroadcastChannel` message makes other tabs
  reload it if they have nothing unsaved; so does getting visible again.
- alphaTab: we do bar-snapped loop selection ourselves (`enablePlaybackRangeSelection: false`).
  Ranges are applied via `highlightPlaybackRange` + `applyPlaybackRangeFromHighlight`, which need the
  MIDI tick cache (after `midiLoaded`). With `isLooping`, `playerFinished` fires at the end of every
  loop repetition (the tempo trainer counts these via `TabPlayer.loopCount`; sections get `lastTempo`
  the same way). A played repetition is not an achievement: only "✓ Clean" (`confirmClean`, key C)
  sets `cleanTempo`, and only that counts as best / target reached. Never derive a "best" from playback. Score markers are `masterBar.section` (`text`, `marker`).
  Loop rest (`loopGap` > 0): `isLooping` is off, alphaTab stops at the range end (and seeks back to its
  start), `TabPlayer` counts the repetition, waits (`resting`) and calls `play()` again. Use `p.active`
  (playing or resting) for "is the player on", not `p.playing`. With metronome or count-in on, `playClicks`
  (click.ts) keeps the beat during the rest, and alphaTab's count-in is skipped on the restart. Mute/solo: `changeTrackMute/Solo` on the
  score's tracks, re-applied on every `scoreLoaded` (`applyMix`). "Music muted" (`musicMuted`, key S, `MuteButton` in
  Sound.tsx) mutes every track the same way and leaves the click channel alone, so the metronome keeps going.
- Practice time in the tab player: `PracticeTimer` runs while `p.active` or the manual timer
  (`PracticeClock` in the song head, key T) is on. Manual-only time passes tempo 0, so it never raises
  `maxTempoPercent`. Sheet music: the metronome (`click.ts`, Web Audio look-ahead scheduling) is separate
  from alphaTab's; switching it on also starts the practice timer. Its settings (`MetronomeSettings` in
  metronome.ts): tempo always in quarter notes (also in x/8), `meter` "n/4"|"n/8", `grouping`, one accent level
  per beat (0 silent … 3 accented), `subdivision` (x/4), `sound` (legacy, kept but unused), `volume`; old `{ bpm, beats }` is read as
  "beats/4". `barClicks()` is the schedule of one bar and keeps silent beats (level 0), so the running
  `Metronome` can take new settings without losing its place (`clickLayout` decides when a new bar starts).
- Tab player metronome: alphaTab's own click (one sound, no accents) stays off (`metronomeVolume` 0). On
  `midiLoad` `TabPlayer.addClicks` writes one note per alphaTab metronome event into the MIDI, on a channel of
  its own (`clickChannel`, after the score's highest, never 9) played by the clicks SoundFont (tabclick.ts).
  Drum kit notes outside channel 9 find no samples (alphaTab only loads samples for programs and channel-9
  keys that occur in the MIDI), so `public/sounds/clicks.sf2` (built by `scripts/soundfont/click_pack.py`
  from GeneralUser's standard kit, drums in `click_palette.json`, each level-matched) stores the drums as a
  melodic preset in bank 99 program 0: no song uses it, so it never replaces a song's drums. It is fetched
  after the guitar packs and appended the same way, then the MIDI is rewritten (`clicksLoaded`); until then
  the clicks use Sonivox's woodblock. The sound is one choice per device for both metronomes (`clickkit.ts`:
  kits map accent levels 3/2/1/sub to a drum and velocity; localStorage `riffgriff.clickKit`, signal
  `clickKit`, menus `ClickKitChips`). Own metronomes (kit `own:<id>`, up to `MAX_OWN`, named; `views/MetronomeDesigner.tsx` on
  `#/settings/metronome`, icons in `views/drumIcons.tsx`) are drum grids: per time signature a note value
  (`sub` steps per beat) and the steps each drum row sounds on, several drums at once (localStorage
  `riffgriff.clickOwn`, signal `ownKits`). Time signatures without a grid follow the grid edited last (`gridFor`:
  its first beat on the one, its second on the others). `beatHits(place, kit)` gives a beat's sounds with
  `at` 0…1 of the beat: the tab player writes them at `tick + at × duration` (`clickNotes`), the sheet
  metronome and rest clicks spread them over the beat; the sheet subdivision is skipped for own metronomes. The sheet metronome and the loop-rest clicks (click.ts) play the same
  drums as WAVs (`public/sounds/clicks/<drum>.wav`, rendered by `click_wavs.mjs`), a synthesized click until
  loaded. Bump `CLICK_SOUNDS_VERSION` when they change; runtime cache `riffgriff-clicks`.
  On/off and volume are channel mute/volume (`applyClicks`, also solo while a track is
  solo, so the click stays audible); kit and accents regenerate the MIDI (`reloadMidi`). The click channel
  is not a track channel, so capo transposition doesn't move it. Count-in is still alphaTab's.
  Preview: `playOneTimeMidiFile`; while it sounds the synth ignores `play()`, so `playPause` pauses first.
  Settings per device in localStorage `riffgriff.tabClick`.
- Guitar sounds (`lib/guitarpacks.ts`): the app starts with Sonivox; on `midiLoaded` `TabPlayer.requestPacks` fetches
  `public/guitars/gu-<program>.sf2` (one GeneralUser GS guitar each, built by `scripts/soundfont/guitar_packs.py`, which
  opens the low-pass filters and sets each pack's level) for the guitars the MIDI plays and appends them with
  `api.loadSoundFont(bytes, true)` while the player is off (loading pauses the synth). alphaTab picks a preset from the
  **last** loaded SoundFont backwards, so packs win over Sonivox only for their program. alphaTab ignores SoundFont
  modulators (GeneralUser opens filters with them: hence the script). Packs aren't precached (runtime cache
  `riffgriff-guitars`); bump `GUITAR_PACK_VERSION` when they change. In dev builds the player is `window.__player`;
  `api.exportAudio` renders a few seconds with the loaded SoundFonts to compare sounds in a browser test.
  Sound settings (`#/settings`, `views/Settings.tsx`, from the gear menu / phone "More"): per guitar and device
  (`lib/guitartone.ts`, localStorage `riffgriff.guitarTone`) "Natural"/"Retro" samples (`samples: new/old`), volume, brightness, ring-out. Every preset
  zone of a pack carries attenuation (48), filter cutoff (8) and release (38); preset generators add to the instrument's,
  so `tunePack` adds the offsets to those bytes before loading ("old" = no pack). Changes apply to songs opened next.
  "Listen" is `lib/tonepreview.ts`: its own off-screen alphaTab with an alphaTex phrase (`window.__tonePreview` in dev).
- alphaTab: `api.midiLoaded.on(handler)` calls the handler at once if a MIDI is already loaded. Don't register a
  one-shot handler with `const off = …on(() => off())`; use a flag in the regular handler.
- Notation / tab view (`notationView.ts`, `TabPlayer.setNotationView`): set per `Staff` (`showStandardNotation`,
  `showTablature`) on stringed staves only, then `api.render()`; `display.staveProfile` is deprecated. Leave
  `notation.rhythmMode` on Automatic: with notation hidden alphaTab draws stems and beams under the tab by itself.
- Notation editor (`#/edit/<path>`, `views/Editor.tsx` + `views/editor/`): `lib/edit.ts` changes the alphaTab model
  in place (pitch, string/fret choice, length, dot, delete/insert, bar check); alphaTab's model has derived fields,
  so after every edit `EditorSession` (`lib/editor.ts`) exports to GP7 and reads it back (`roundTrip`) instead of
  patching them. The history holds those GP7 bytes (undo = load an older one). Strings are numbered 1 = lowest in
  alphaTab; show musicians' numbers (1 = highest). Pitches in edit.ts include the capo, not the staff transposition.
  Rendering runs in a worker: the bounds lookup's notes are copies, compare by index, never by identity; draw the
  selection on `postRenderFinished` (the lookup isn't ready at `renderFinished`). alphaTab's `beatMouseDown` gives
  one beat at the spot, not necessarily of the clicked voice, so clicks pick the nearest note head of any voice. Saving: `saveTabFile`
  (store.ts) via `Folder.writeFile`/`backupFile` (handle source only; originals go to `.riffgriff/originals/`),
  else a download; older formats become a new `.gp` next to them (`editedPath`).
  Note input (key N, `EditorSession.inputMode`): letters write new notes with `inputDuration` (`typeNote`: fills the
  selected or next rest, else inserts after the selection); outside it letters change the selected note. Mouse:
  `editplace.ts` turns the pointer into a staff position and a place in the bar (a bar's notation bounds start at the
  top line and span four spaces; with notation + tab the first bounds of a staff are the notation). In dev builds
  the session is `window.__editor` for browser tests.
  Original beside the score (key O, `views/editor/Original.tsx`): one or more photos/PDFs of the library, ticked in
  reading order (`originalCandidates` in `lib/original.ts` ranks them), shown as one run of pages (`pagePart`); stored
  per song as `original` {paths, page, zoom}. Hidden folders (names starting with a dot; the scan leaves them out of
  the library) are offered first as a tree: `Folder.scanHidden` reads their photos/PDFs on demand (`hiddenFiles` /
  `loadHiddenFiles` in store.ts; `isHiddenSheet` skips `.riffgriff` and `.git`), paths like `.fotos/Danza/S1.jpg`
  go into `original.paths` like library keys. Or files from anywhere on the computer: Chrome/Edge keep their
  `FileSystemFileHandle`s per device in IndexedDB (`lib/originalfiles.ts`, key per folder + song; the browser asks
  for read access again on a new visit, a moved file throws `NotFoundError`); other browsers show them for the visit
  only. In browser tests stub `showOpenFilePicker` with OPFS file handles. Pane width, "Brighten" (the sheet view's
  CSS filter, `riffgriff.editOriginalClean`) and the side panel's fold (`riffgriff.editPanel`) are per device.
  Notation size: `EditorSession.zoom` (− / + in the toolbar, keys + and −, Ctrl + wheel on the score), steps
  `EDIT_SCALES`, per device (`riffgriff.editScoreScale`); the bounds lookup is in rendered pixels, so overlays follow.
  Bar checking (key K, `views/editor/CheckStrip.tsx`, logic `lib/barcheck.ts`): checked bars per song as `checkedBars`
  (0-based master bar indexes); Enter ticks the selected bar and jumps to the next unchecked one. The session draws
  the frame and ticks from the staff's bar bounds (a master bar's bounds also span tempo marks above the staff).
  Whole bars (`lib/bars.ts`, panel section `BarTools` in `views/editor/Panel.tsx`): copy / cut / paste (after the marked
  bars) / overwrite / empty bar before or after / delete, always in every track. They work on alphaTab's JSON form
  (`JsonConverter`, nested Maps) and build a new Score (`EditorSession.restructure`); copies get fresh ids via
  `new alphaTab.model.Bar().id` etc. (the GP7 writer links bars, voices, beats and notes by id). Marking: `anchor` +
  selection (`range`), Shift+←/→ by beat, Ctrl+Shift by bar, Shift-click; the clipboard is `barClipboard` (all tracks).
  Data kept per bar follows via `lib/barmap.ts`: every history entry has bar ids; on saving into the folder
  `moveSongBars` moves `checkedBars`, sections and the last loop (not for downloads or "saved as"). Ticks set while
  bars moved and the file is unsaved wait in `EditorSession.pendingTicks` (by bar id).
  Chords: the panel's "Selected" lists every note starting at the selected spot, all voices (`editor/BeatNotes.tsx`);
  "+ Note" (`EditorSession.addNext`) or Shift + letter adds one, in note input a click on a beat's note heads joins its
  chord (`Spot.chord`, ghost labelled "+ F"). Ctrl+↑/↓ octave, S next string. Tab positions: `placeOnString` keeps the
  string if the fret is within `HAND_REACH` of `handPosition` (fretted notes of the beat, else its neighbours), else the
  string closest to the hand (open strings count as close); `stringChoices` / `moveToString` for the panel's chips.
  Second voice (`lib/voices.ts`): alphaTab needs the same number of voices in every bar of a staff (else
  `Voice._chain` crashes in `finish`), so `ensureVoices` adds empty voices (one `isEmpty` beat) everywhere; a bar's voice
  is filled with rests once something goes in, and `tidyVoices` (in `apply`, keeping the selection's bar, and before
  saving) empties rest-only voices again. V = same time in the other voice (`sameTimeIn` splits a rest to start there),
  Shift+V = `moveToVoice` (the note keeps string/fret, plain length), toolbar "Voice 1 | 2"; lengths in voices beyond
  the first go through `fitLength` (following rests make room / fill up). Times are `playbackStart` ticks from the bar.
  Repeats (`lib/repeats.ts`, panel section `editor/RepeatTools.tsx`): on master bars (`isRepeatStart`, `repeatCount` =
  plays in all, voltas = bit masks in `alternateEndings`); `EditorSession.changeMarks` applies them and keeps the
  marking. The play order is alphaTab's own (`MidiFileGenerator.tickLookup`), so it matches playback.
  Tuplets (`lib/tuplets.ts`, key T, toolbar "Triplet", panel row `editor/TupletRow.tsx`): `tupletNumerator/Denominator`
  per beat; works on notes marked in one bar (`EditorSession.markedBeats`), else the selected beat's tuplet group, else
  it and the next n−1. A bar that added up keeps adding up (rests after it give or take the time); one that didn't is
  left as it is (triplets read as eighths get fixed). In note input T makes the rest typed into triplet rests first.
  Ties and slurs (`lib/ties.ts`, keys L / Shift+L, panel row `editor/ArcRow.tsx`): a tie is `isTieDestination` on the
  same pitch in the next beat (`beatAfter` crosses the bar line; a rest there becomes that note, same string); a slur is
  Guitar Pro's legato, `Beat.isLegatoOrigin` on every beat but the last (over the marked notes, else this and the next).
  Slurred notes going on to another fret of the same string get `Note.isHammerPullOrigin` (H/P in the tab, played
  legato); `tidyHammerPulls` (in `apply`/`restructure`) drops one whose string doesn't go on in the next beat.
  New pieces (`lib/newscore.ts`, "+ New" = `views/library/NewPiece.tsx`, panel section `views/editor/PieceTools.tsx`):
  `buildScore` makes an empty guitar/bass score on the model (`Score.tempo` is a getter: the tempo is the tempo
  automation of master bar 0); `createTabFile` (store.ts) writes it into the folder, or keeps it only in `files` where
  the folder can't be written (no library entry; the editor works without one). Guitar Pro also stores the sound as an
  Instrument automation on the first beat, which wins over `playbackInfo.program`: change both. "From bar 1" changes
  (key, time) reach up to the first bar that already had another value. "Last used" and the paths created on this device
  are localStorage `riffgriff.newPiece`; saving a piece made here skips the originals copy. `middlePitch` follows the
  clef (bass clef starts typed notes around D3 written). Typing at the end of a full bar goes on in the next bar
  (`typeNote`); at the end of the full last bar `needsNewBar` makes the editor add a bar first.
  Changes inside the piece (`views/editor/BarChanges.tsx` in the bar section): `setMeter` / `setKey` / `setTempo` take a
  `from` bar and reach up to the next change; `changesAt`, `tempoAt`, `removeChange`. Tempo marks are tempo automations
  at `ratioPosition` 0 of the master bar.
- Routes are hash-based (`router.ts`: `route` signal, `parseHash`, `songHref`, tested): `#/song/<encodeURIComponent(path)>?section=<id>`. The path is encoded, so a
  literal `?` always starts the query. The Vite plugin copies fonts and the soundfont into `public/`
  (gitignored).
- Verify changes with tests **and** a browser run; for UI changes look at screenshots.
- Design decisions: show options visually before building. Screenshot the real app (seeded OPFS data,
  every theme) and put them side by side on a private claude.ai artifact page; the user picks there.
- Themes: `src/lib/theme.ts` lists them (default `amp`; `studio` is the plain base: `styles.css`, which imports one
  file per area from `src/styles/` in a fixed order — keep the order, add rules to their area's file). Each other theme is `src/themes/<id>.css`: variables under `:root[data-theme='<id>']`,
  rules nested under `:where(:root[data-theme='<id>'])` so they have the same specificity as the base
  rules they replace (otherwise a theme's `button {}` beats base `.tabs button`). Theme CSS is imported
  after `styles.css`. The choice is per device in localStorage (`riffgriff.theme`), not library.json.
  Fonts are self-hosted in `src/assets/fonts/` (licenses in its README); never load from Google.
  Every theme's text/fill pairs, incl. its calendar ramp, must reach 4.5:1.
- Logo: `src/views/Logo.tsx`. `<Logo>` (pick with strings and three dots) is the one app mark in every
  theme; themes only recolour it via `--logo-pick` / `--logo-dot`. `<ChordIcon>` (chord box) is the
  secondary icon for sections. `public/icon.svg` (favicon, PWA icon) is the Amp colouring (default theme).
- Today is the planner (`Today.tsx`, logic in `plan.ts`, stored as `lib.plan`). Routines work like playlists:
  `plan.routines` is a record by id (its order is the order of the tabs; a record so that `mergeLibrary` keeps changes to
  different routines; ids start with a letter), `plan.current` is the chosen one. The single `routine` of older
  versions becomes the routine `main` with an empty name (shown as "My routine"). A day without its own
  `items` follows the chosen routine; the first edit copies it into the day (`editToday`), keeping item
  ids so checks survive switching. `source: 'suggest'` marks a day's list made of suggestions (no routine active).
  Songs are added in `today/SongPicker.tsx` (filter logic `picker.ts`): two columns on a computer, ticking on a phone;
  rows are sorted by dragging (`today/useDragSort.ts`, arrow keys on the grip). Change the plan only via `withPlan` inside `mutate`. Plan links
  carry `?plan=<item id>`; `PlanNudge` (tab and sheet view) shows the time hint from the visit's practice
  timer. Stats count real practice only (sessions, ✓ Clean, own ticks), never playback alone.
- Above the plan stands at most one line, the observation of the day (`observation.ts`, `today/ObservationLine.tsx`): progress,
  a forgotten song or the mix of tags, chosen once a day and kept in `plan.observed`. No blame, nothing on days with nothing to
  say. The daily goal, weekly goals and day ratings of older versions are gone (their data stays in the file).
- Many play from an open tab without the timer. So `SongEntry.opened` notes the days a song was open for two minutes
  (`opened.ts`, `useNoteOpened`), `Library.openedSince` since when. Use `lastPlayed`/`playedDays` for "not played for …" and
  practice days a week; never show it as practice time. Claims about gaps need `openedSince` to reach back far enough.
- Preparing a gig: `Routine.gig` (format in plandata.ts, logic `gig.ts`, UI `today/GigView.tsx` + `GigDialogs.tsx`) replaces
  the routine's checklist. Phases by date (`gigPhase`): judge every song once, daily (one focus song, one to keep warm, the
  rest folded away on purpose: the user asked for less at once), the last days the whole set (`gig.rehearse`, 0 = none, default 2; never before all songs are judged), the day, over. A song is
  finished after confirmed runs on two different days; playback never counts. Time estimates are rough and use the
  practice days a week from the history (`weekDays`). `gig.songs` is keyed by song so that merging works per song.
- Library filter: `Filter.tags` (✓, `tagMode` all/any) and `Filter.exclude` (✕) come from one `TagFilter` popover;
  a tag is never in both. Filter and picker tag lists use `allTags(lib, existingPaths)`, so tags that only sit on
  orphaned entries don't show up there; `TagManager` (`tagUsage`, `removeTags`) and `Orphans` (`removeSongs`)
  at the bottom of the library clean up in bulk.
- Status changes go through `changeStatus()` (library.ts), never `updateSong(..., { status })`: it keeps
  `statusLog` (one entry per day, the first entry notes the status before the first change). Songs
  without a log count as "current status since addedAt".
- History: weeks start on Monday and are keyed by their Monday (`weekStart`). Never draw a week as a
  point on its Monday (it reads as practice on that day): label the current week "This week", show
  spans in tooltips (`weekSpan`), draw weekly curves as steps over the 7 days.
- History dashboards: chart components in `src/views/charts.tsx`, aggregations in `history.ts`. The
  Songs timeline uses one CSS grid for every line (`.tl-line`), so the time axis, rows and the opened
  tempo chart line up; positions are percentages from one `XScale`. Stretched SVGs
  (`preserveAspectRatio="none"`) need `vector-effect="non-scaling-stroke"` and an absolutely
  positioned svg inside a sized box, otherwise they grow to their viewBox ratio.
- Track picker: in `SoundMenu` on a computer, in the drawer's Sound tab on a phone. Only shown for files with
  more than one track.
- Sheet music = PDFs and photos (`isSheetFile`, `fileKind` = `tab | sheet` in library.ts); they open
  `SheetView` instead of the player (app.tsx). `src/lib/sheet.ts` puts both behind one `SheetDoc`
  (pages, size at 100 %, render to canvas); photos are 595 px wide at 100 % like an A4 PDF.
  Photo folders: `libraryItems()` turns scanned paths into library keys; a folder with only photos is
  one key ending in `/`. `files` maps keys to a `FileRef` (a photo folder's first page), `pageFiles`
  holds a folder's pages. New entries get `folderTags()`.
  pdf.js loads lazily (`src/lib/pdf.ts`); its fonts and wasm decoders are copied to `public/pdfjs/`
  by the plugin in vite.config.ts (gitignored, precached). Sheet music sessions have `maxTempoPercent: 0`:
  show "–" and leave them out of tempo charts. `node-fs.d.ts` types the two node:fs calls in
  vite.config.ts (no @types/node). In browser tests, stub `showDirectoryPicker` and write PDFs/photos as bytes into OPFS.
- Start page (`Start.tsx`): side panel with the open button, collapsed to a rail below 1200 px
  (`useSidePanel`). About pages live in `Info.tsx` (Why with the swipeable `FeatureTour`, Guide, Imprint);
  routes `#/why`, `#/guide`, `#/imprint`, `#/privacy` work with and without a folder (the `?` link in the top bar).
- Top bar on a computer (app.tsx, parts in Chrome.tsx): nav left; right `top-tools` (♥ support text link, `?`, gear
  `SettingsMenu` with language and theme as segmented buttons; later settings go there too), then `FolderPill`
  (folder name = switch folder, save state = save now). Phones keep `LangSelect`/`ThemeSelect` in the drawer.
- Screenshots for the tour are generated, never hand-made: build, start the preview, then
  `CHROMIUM=/usr/bin/chromium uv run --with playwright --with pillow scripts/screenshots.py` writes
  `public/screenshots/*.webp` (committed, precached). It loads the demo library (see "Demo" below) into OPFS,
  dated 2026-12-05 with the clock frozen there. Regenerate after UI changes.
  One run writes both sets: computer (1440×900) and the phone set for the tour on phones in
  `public/screenshots/phone/` (412×915 touch, stored at 1.5×); `FeatureTour` picks it with `useMedia(PHONE)`.
  Tour slides that combine captures (analysis, notation views, the other device) are laid out in
  `scripts/tour_stage.html` and rendered by `compose()`; `--raw <dir>` keeps the captures to tune that layout.
  Tour slides live in `info.tour` (en/de, `TourSlide`); `only: 'phone' | 'computer'` limits a slide to one tour.
  Sheet music: the generator renders notation to SVG in Node (alphaTab `ScoreRenderer`, engine `svg`, Bravura
  via `@font-face`) into `<out>/.render/*.pdf.html`; screenshots.py prints those to PDF with Chromium. Set
  `staff.displayTranspositionPitch = 0` for non-guitar notation, else it is written an octave up.
- Start page widths: side panel from 1200 px, rail from 700 px; on a phone (`PHONE` in views/hooks.ts) the
  app-like start screen of `StartPhone.tsx` (open button, tiles to Why and Guide, small imprint/privacy links;
  about pages open as pages of their own with "← Start"). Chrome on Android has `showDirectoryPicker`. Browsers
  without it on a touch screen (no fine pointer; iPhone/iPad only before iOS 18.4, see `canPickFolder` in sources/browser.ts) get `Unsupported` with a copy-link button; test it with `delete window.showDirectoryPicker` plus a touch viewport (`has_touch`).
- Folder sources (`src/lib/sources/`): `index.ts` lists them (`SOURCES`), each is a `FolderSource` in its own file:
  `handle.ts` (Chrome, Edge) reads and writes library.json in the folder; `browser.ts` (Firefox, Safari, iPhone/iPad)
  reads the folder via `<input webkitdirectory>` on every visit and keeps library.json in IndexedDB
  (`library:<folder name>`), seeded once from the folder's own library.json. The open `Folder` is held in `folder`
  (store.ts); open one with `openFolder(f)`, which also remembers it (`Folder.remember` plus the shared
  `lastFolder` entry read by `lastOpened()`; older versions only had the per-source keys, still used as fallback).
  Code outside `sources/` asks capabilities, never the source: `dataLocation` (folder | browser), `saveOnOpen`,
  `refreshAsks` + `refresh()` (a browser folder is rescanned by picking it again), on the source `reopens`,
  `uploadDialog`. A new source (cloud) = a new file in `sources/` + an entry in `SOURCES` (+ CSP, privacy page).
  The start page uses the source of the last folder, else the first available one; none available → `Unsupported`.
  Going through a folder is slow on Android, so a handle folder opens with the paths of the last scan (`Folder.lastScan`,
  IndexedDB `rootScan`) and scans in the background (`scanAfterOpening`, `scanning`); only entries already in
  library.json show until then. A path keeps its `FileRef` while the folder is open: an open song or editor loads
  again when the `FileRef` changes. Titles of new files: `quickmeta.ts` reads them without alphaTab (GP3–5, GP7/8), `meta.ts` falls back to a full parse. Step times of the last opening: `opentimes.ts`, shown at the end of the settings.
  Reload: the hash route survives, the open folder doesn't. `openFolder` sets sessionStorage `riffgriff.folderOpen`
  (cleared by `closeFolder`, so "Switch folder" still ends on the start page); at start-up `tryResume()` (resume.ts)
  then reopens the last folder via `reopenQuietly()` (handle source, if permission is still `granted`), else
  `Resume.tsx` offers one button (`reopen()`: Chrome asks again, Firefox picks the folder again). In browser tests
  stub `queryPermission` to return `'prompt'` to see that screen. Never copy the folder's files into the browser.
  Backup: download/load library.json at the bottom of the library (`DataBackup`). Code only needs `FileRef`
  (`name`, `getFile()`), never a `FileSystemFileHandle`. File dialogs call back on `change` only: a `cancel`
  event may come *before* the files (Playwright Firefox does that), so never treat it as the end; a `pick()` or
  `refresh()` cancelled there just stays pending.
- Phone layout: `PHONE` (max-width 700px, or a touch screen under 500 px high = phone turned sideways) and
  `useMedia` in `views/hooks.ts`; CSS repeats that query as `@media (max-width: 700px), (max-height: 500px) and (pointer: coarse)`. Structural changes go through
  `useMedia(PHONE)` (app.tsx: no top bar, only `PhoneSaveAlert` when saving failed; `TabBar` from `PhoneNav.tsx` at the bottom,
  hidden on a song page); pure layout through that `@media` query in the area's CSS file. Drawers that
  slide up from the bottom: `<Drawer>` (`Drawer.tsx`, styles in `styles/phone.css`). The shell is `100dvh`, so
  the tab bar stays above Chrome's address bar. On a phone the library is `library/PhoneList.tsx` (grouped by
  status, titles cut off with an ellipsis, ⋯ opens the details: a short summary with status chips, the form behind
  "Edit"). Its head is `library/PhoneToolbar.tsx`: title, search + "Filter" (a drawer with file type, status, sort and
  `TagList` from TagFilter.tsx), active filters as chips. "Scan the folder again" is in the More drawer. History → Songs
  is a ranking with a minutes bar (`.tl-phone`) instead of the timeline; the four History stats become one card (CSS only). Test with a 412×915 viewport, `is_mobile` and `has_touch`, and check
  `document.documentElement.scrollWidth` stays 412 (a too wide element makes Chrome zoom the whole page out).
  Song pages on a phone: no tab bar; `song/PhonePlayer.tsx` (tabs) and the `phone-player` bar in SheetView put
  play/loop/tempo (or timer/pages) at the bottom and everything else in a `<Drawer open={…}>` that stays mounted
  while closed (a running sheet metronome would stop on unmount). The drawer has tabs (`DrawerTabs`, `Row`,
  `Toggle` in `song/PhoneDrawer.tsx`): tabs Practice · Sections · Sound · Notes, sheet music Metronome · View ·
  Notes (the metronome tab stays mounted, only `hidden`). Sections there are a list to tap (loops it, closes the
  drawer), editing behind "Edit". The song status stays in the song head as a small pill (often changed right on opening). Drawers sit at z-index 10000+, above alphaTab's
  cursor and selection layers. Notation size on a phone: `TabPlayer.setScale`, steps and the per-device value in
  `song/scoreScale.ts` (a computer always uses 100 %); its −/+ and the focus-mode button float on the score
  (`ScoreTools`). Focus mode (`song/focusMode.ts`) hides everything but the score and asks for full screen; the score keeps
  `FocusBar` (phone: `phone` prop, compact tempo; held upright ▶ only and no notation size).
  ✓ Clean is in the drawer's Practice tab on a phone, not in the section bar.
  Plan on a phone: it has one short line per item (`today/PhonePlan.tsx`: tap opens time/practice/remove, ▶ practises);
  the routine's actions are behind ⋯ (`RoutineMenu`). Editing the routine uses the computer's rows.
- Donations: Ko-fi (`KOFI` in Info.tsx; `.github/FUNDING.yml`). Only plain links, never Ko-fi's widget or
  script (no third-party requests before a click). Supporters get nothing others don't: no perks in texts
  or features, so it stays a donation.
- Third-party licenses: the build writes `licenses.txt` (plugin `licensesFile` in vite.config.ts, list
  `THIRD_PARTY`; font license texts in `src/assets/fonts/licenses/`). A new runtime dependency or font
  goes into that list and into the short list on the Imprint page (`Info.tsx`).
- Charts/heatmaps follow the dataviz skill: one-hue sequential ramp, fixed buckets, and every text/fill
  pair checked for >= 4.5:1 contrast (calendar ramp in `src/styles/history.css`, `.level-0` … `.level-4`).

## Demo
- The app ships a demo (start page "Try the demo", also where no folder can be opened, e.g. iOS before 18.4): `public/demo/`
  (committed, precached, ~180 KB; `.gitignore` re-includes it). Built by `scripts/demo-library.mjs` (pieces as
  alphaTex → `.gp` via `Gp7Exporter`, library.json with example statuses/sections/sessions/plan, `index.json` =
  file list + `anchor` day) and `scripts/demo_files.py` (prints the sheet music HTML to PDF with Chromium):
  `CHROMIUM=/usr/bin/chromium uv run --with playwright scripts/demo_files.py`. Only public domain or self-written
  pieces, own arrangements of traditional songs. The generator checks that every bar of every track is full.
  The GP files and JSON come out byte-identical; the PDF differs on every run, so `git checkout` it unless the
  minuet changed. Paths used by `screenshots.py` (Romance, Iron Gallop, Rising Sun, Minuet) must stay.
- alphaTex (alphaTab 1.9): a duration on a note (`5.1.8`) also applies to the following notes; note effects go
  before the duration (`5.3{h}.8`, `{b (0 4)}`, `{v}`, `{sl}`, `{pm}`), beat effects after it (`.4{d}`, `.8{tu 3}`).
  Write `\tuning (E4 B3 G3 D3 A2 D2)` in parentheses, highest string first (without them, a track that starts
  with rests fails). Drums: `\instrument percussion`, `\articulation defaults`, then names like `KickHit`,
  `SnareHit`, `HiHatClosed`, `CrashMediumHit`, `RideMiddle`. Shuffle: `\tf triplet-8th`.
- In the app: `sources/demo.ts` is a `Folder` with `demo: true` (no `FolderSource`, not remembered as the last
  folder). Files are fetched from `demo/`; library.json is read from there only when the browser has no copy yet,
  with every date moved by `anchor` → today (`shiftDates`, demodata.ts), then lives in IndexedDB `demoLibrary`.
  The shipped file never changes. `restartDemo()` (store.ts) deletes that copy and opens it fresh. A reload
  reopens the demo (sessionStorage `riffgriff.folderOpen` = `demo`). `DemoBar` (app.tsx) marks the data as made
  up on every page but a song's.

## Promo videos
- `scripts/promo/` renders the ad videos from the demo (nothing hand-edited): `capture.py` records footage from
  `vite preview` (CDP screencast resampled to 30 fps; `SHOTS` play a song, `FLOWS` are scripted clicks/taps with a
  visible pointer whose path goes into meta.json, `STILLS` are screenshots), `stage.html` is the motion-graphics page
  (everything a pure function of `t`; styles a–d, `fmt` wide 1920×1080 / tall 1080×1920), `render.py` screenshots it
  frame by frame into ffmpeg and adds the music (loudnorm −14 LUFS). Current style: `e` (~59 s, tall first: a hook
  that says what the app is for, `--hook ask` (question to beginners) or `show` (the app playing at once), then the
  guide tour's features in its order, why, end card; the chosen ads are English with `--hook show`; wide shows the
  computer recordings with the text on the left and ends with the phone, tall the phone and ends with the computer); `d` is the older ~50 s tour. `--stills 1,5,9` writes PNGs of
  those clip times instead of a video, to check a layout. Tall layouts keep text and the phone out of what
  Reels/Shorts cover: top ~220 px, bottom ~400 px. capture.py hides the demo bar and toasts. Run: `CHROMIUM=/usr/bin/chromium uv run --with playwright python scripts/promo/capture.py OUT [--lang en]`,
  then `uv run --with librosa python scripts/promo/beats.py TRACK.mp3 beats.json` and
  `uv run --with playwright python scripts/promo/render.py OUT video.mp4 --style d --fmt wide|tall --music TRACK.mp3 --beats beats.json --start 2.624`.
- On the site: `public/video/riffgriff-{wide,tall}.mp4` + `poster-{wide,tall}.webp` (`PromoVideo.tsx`: thumbnail beside
  the Why intro on a computer, a card on the phone's start screen, both play in a modal `<dialog>`, `preload="none"`,
  mp4 not precached). Re-encode a new render for the web (~10 MB, Cloudflare Pages allows 25 MiB a file):
  `ffmpeg -i in.mp4 -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart out.mp4`,
  poster = frame at 1 s as WebP. Update the `VideoObject` in index.html (duration, date) with it.
- The tab editor's video (YouTube `PqTkVI8iEug`) is only linked (`VideoThumb`, README), never embedded or added here:
  it shows a photo of printed sheet music. `poster-editor.webp` and `.github/readme-video-editor.jpg` show our own piece.
- Music: external tracks (Pixabay) are never committed; keep the track's page link as licence proof. Styles a/b use
  `render_audio.mjs` (alphaTab synth in Node). alphaTab 1.9 pitfall: `AudioExportOptions.playbackRange` renders
  silence, so it renders from bar 1 and cuts.
- Camera: fixed framings per scene (`cam` keyframes), never one that follows the mouse (the user found it blurry),
  and no beat-synced zoom punches (user: old-fashioned). Long flows are time-warped (`warp`), idle stretches fast.

## Repo rules
- Never commit copyrighted tabs, PDFs or photos of sheet music. Test data must be self-written or
  public domain. `.gitignore` excludes GP files, PDFs, JPG/JPEG/PNG and library.json.
- Commit, push or open PRs only when the user asks.
