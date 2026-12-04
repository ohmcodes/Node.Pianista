# Pianista — project handoff (read this first in a new session)

Everything needed to continue the project without the original conversation. Keep this file current: **update the "Status", "Backlog" and "Change log of this doc" sections whenever you finish work.** Repo: https://github.com/ohmcodes/Node.Pianista · Site: https://pianista.ohmcodes.com · Port **3019** (https dev port 3020).

## 1. What it is
A Simply-Piano / flowkey style learning app (brand name **Pianista**; repo name is Node.Pianista). Notes fall onto a keyboard; the app listens through the microphone (tablet / PC / USB-C mic) and either **waits** for the right notes or lets you **play along** with Perfect/Good/Bad/Missed scoring. Plus: community sheets, a piano-roll sheet editor with print/PDF, multi-track composer with MP3 export, imports (MIDI/MusicXML/audio), a game with leaderboards, SoundFonts, and builds for web, itch.io, Windows (Electron) and Android (Capacitor).

## 2. Owner preferences (from the user; also in CLAUDE.md and Claude memory)
- Node.js conventions: tiny `server.js`, modular folders, `.env.example`, Dockerfile, docker-compose, and always-current README / CHANGELOG / FEATURES / developer docs / user docs / `docs/GUIDELINES.md` (add an entry for every non-obvious decision).
- Git: author `ohmcodes <ohmcodes@gmail.com>` (repo-local config); commit message ends with `Co-Authored-By: Mark-Oasan <markoasan@gmail.com>`; **never** add Claude/Anthropic as co-author. **Commit and push at the end of every phase** (standing approval). GitHub account for this repo is ohmcodes (credential helper pinned with `credential.https://github.com.username`).
- Model use when delegating: Haiku = scans/docs/harvest batches, Sonnet = code + tests, **Opus not run on every feature** (only on request / stubborn bugs).
- Run phases back-to-back without asking "what next?". Stop only for real blockers (credentials, product decisions).
- Footer copyright reads **© <year> ohmcodes.com**; donation links (BuyMeACoffee, PayPal, Patreon) are in `functions/config.js` and `public/js/config.js`.
- Title/branding in the UI is just **Pianista** (not "Node.Pianista").
- The user tests on a tablet/Android/iPad via the web first; microphone needs HTTPS (see §6).
- Deployment: the Docker image is **lean — nothing baked in**; the owner's own startup script runs `deploy/runtime-steps.txt`.

## 3. Architecture
```
server.js                  tiny entry (http 3019 + self-signed https 3020 in dev)
libs/app.js                express app, CORS allow-list, static /public, rebuilds sheet index at start
libs/db.js                 node:sqlite (users, sessions, progress, ratings, comments, scores); data/pianista.db
libs/https.js              self-signed LAN cert (SAN = localhost + LAN IPs) so tablets can use the mic
libs/rateLimit.js          in-memory limiter
routes/                    auth, social (progress/ratings/comments), scores (leaderboards), community (publish), index
functions/                 auth (Bearer sessions, Google/itch verify), notation (starter-sheet notation + rebuildIndex), config, harvestStatus, midi (re-export)
public/                    the whole frontend: vanilla ES modules, NO build step
  index.html, css/theme.css, sw.js (network-first), manifest.webmanifest, icons/, favicon.svg, auth-itch.html
  js/app.js                router (#/ , #/play/<id>, #/game[/<id>], #/edit[/<id>], #/compose[/<id>], #/import, #/help), theme, footer, account
  js/engine/player.js      lesson clock + judging (wait / follow / demo(Listen) / A-B loop / metronome), settings applied live
  js/engine/stage.js       canvas: falling notes, keyboard, 9 backgrounds, 8 hit effects, multi-touch keys
  js/audio/                synth.js (7 built-in instruments, sustain/damper), sf.js (SoundFont engine via vendored SpessaSynth), shared.js (ONE shared Synth),
                           export.js (offline render + MP3/WAV/MIDI, real-time capture for SoundFonts), pckeys.js (PC keyboard layouts + Web MIDI), recorder.js (mic or keyboard recording)
  js/mic/                  detect.js (pure expected-note spectrum check), mic.js (device picker, onsets/offs)
  js/editor/               roll.js (piano roll: size 60–200%, key range, pan/zoom/pinch, step cursor, key lighting), engrave.js (grand-staff SVG for print/PDF)
  js/shared/               lesson.js (validation/finalize, shared with the server), midi.js, musicxml.js, transcribe.js (audio->notes)
  js/ui/                   library, playerView, editor, compose, import, game, help, account, soundPicker, store (localStorage)
  vendor/                  lame.min.js (MP3, LGPL), spessasynth/ (bundled worklet synth, Apache-2.0)
  sheets/                  starter/ (committed), harvested/ + community/ + index.json (generated, gitignored)
scripts/                   build-sheets, sheets-src (15 starter sheets), harvest/ (run, worker, check, reclassify, adapters/mutopia + openhymnal),
                           fetch-soundfonts (+ soundfonts.config.json), build-all (client bundle + itch zip), build-apk, make-icons, media/ (run, capture, itch)
electron/main.cjs          Windows shell (custom secure scheme app://pianista)
deploy/                    Caddyfile, runtime-steps.txt, run-steps.sh
test/                      core, api, midi, import, hymns, syntax (parses every JS file)
docs/                      DEVELOPER.md, USER.md, GUIDELINES.md (the "why"), HANDOFF.md (this), media/ (README gallery)
itch/                      generated cover/banner/social + DESCRIPTION.md (itch page text + butler commands)
```
Data model: **lesson JSON** `{id,title,composer,genre,level,bpm,timeSig,hands,tracks:[{hand:'R'|'L',notes:[{t,d,midi,lyric?}]}],license,source,creator,minMidi,maxMidi,duration,noteCount}`; times are **beats** (quarter notes). Every sheet needs a `license` (index drops sheets without one).

## 4. Commands
```powershell
npm install ; npm start          # http://localhost:3019  https://<pc-ip>:3020
npm test                         # 21 tests incl. syntax parse of every JS file — run before every commit
npm run harvest                  # import free sheets (Mutopia piano + Open Hymnal) — idempotent, resumable, daily via harvest:daemon
npm run soundfonts               # free SoundFont banks into public/soundfonts (~200 MB; -- --all adds Salamander 310 MB)
npm run build:sheets | harvest:reclassify | icons
npm run build:itch | build:electron | build:apk   # dist/itch/*.zip, dist/electron/*.exe, dist/android/*.apk
npm run media                    # screenshots, demo mp4/gif, itch cover/banner/text, README gallery (Playwright + Edge, ffmpeg-static)
```
Env for packaging: `JAVA_HOME=C:\Java\jdk-17.0.21+9`, `ANDROID_HOME=C:\Users\ohmco\AppData\Local\Android\Sdk`. Capacitor is pinned to **v6** (v7+ needs JDK 21). ffmpeg is not installed system-wide (media uses `ffmpeg-static`).

## 5. Status (what exists, all pushed to main)
Phases 0–9 done: player (wait/follow/listen/loop/metronome/backing modes), mic detection, PC keyboard (3-row + classic), Web MIDI, multi-touch; library with ~768 sheets (15 starter, ~450 Mutopia piano, ~320 Open Hymnal hymns/carols: 61 holiday, 252 worship, 6 easter) with chips + filters + ratings; accounts (guest/Google/itch, Bearer tokens) + synced progress + comments + community publishing; editor (piano roll, lyrics, step input, record via mic or keyboard, print/PDF); composer (multi-track, 7 instruments, record, export MP3/WAV/MIDI, make lesson); import (MIDI, MusicXML, audio/video beta transcriber, record-to-lesson); game (daily challenge, leaderboards); SoundFont picker (YDP grand, Kawai upright, GeneralUser GS, user .sf2); PWA; builds for itch zip / Electron portable exe / Android debug APK; media automation. See FEATURES.md and CHANGELOG.md (latest 0.13.0).

**Added 2026-12-04:** Free play screen (`ui/freeplay.js`, `#/free`), global sustain (`audio/sustain.js`, MIDI CC64, Space in free play, stage pill + DOM badge), player chord shortcut (`Player.chordAssist`). Browser-checked with synthetic key calls only (no real MIDI pedal / mic). Tests: `test/play.test.js`.

**Added 2026-12-03 (unreleased, see CHANGELOG "Unreleased"):** notes strip overlay (♫ on the stage; `public/js/engine/strip.js`, pushed), neon embers hit effect + dark background (`stage.js` `fxEmbers`, `drawNeonLine`, bg `ember`), transcriber `cleanFrame` (`shared/transcribe.js`). Previews were rendered with Playwright + Edge against a second server on another port (`PORT=3055 node server.js`); in-app browser pane could not reach localhost.

Verified in a browser/automation: the player flow, wait/follow judging, hands switching live, multi-touch, editor/compose interactions, MP3/WAV/MIDI export, SoundFont playback (3 banks), transcriber on synthetic audio, Electron app launches and renders, APK builds and has mic permissions, 21 tests.
**NOT verified:** real microphone on a tablet/phone (only synthetic spectra), APK installed on a device/emulator, Google/itch sign-in (no client IDs), itch embed mic permission, Docker run, DNS/TLS on pianista.ohmcodes.com, real MIDI/PC-keyboard hardware.

## 6. Gotchas (learned the hard way)
- **Mic needs a secure context.** `http://192.168.x.x:3019` cannot use it → open `https://<pc-ip>:3020` (self-signed; accept once) or localhost. Production: HTTPS via the reverse proxy.
- **No build step ⇒ a syntax error ships.** `test/syntax.test.js` parses every JS file; always run `npm test` before committing (an unchecked patch once pushed a broken file).
- **Don't put `//` comments in the middle of one-line statements** when patching (it swallowed the rest of the line).
- Browser module cache: after editing JS, hard-reload; test with `?v=N` on the page URL does not bust imported modules — reload the tab.
- The header theme button id is `themeBtn`; the player panel has its own `#mode` select (duplicate ids confused tests once).
- Windows/Git-bash: `pkill` doesn't exist (use PowerShell `Stop-Process` on the port); `gradlew.bat` must be run as `.\gradlew.bat`; Node 24 needs `node --test test/*.test.js` (not the dir).
- `node:sqlite` is built in (experimental warning); no native modules to compile.
- Heredocs with quotes/backticks break in bash tool calls: write patch scripts to a file and run them.
- Electron needs `signAndEditExecutable:false` (no cert / symlink privileges); the exe is unsigned and has no embedded icon.
- Android: the `sdkmanager` wrapper now launches an "Android CLI" with a terms prompt — don't use it; Gradle auto-downloads the needed SDK platform.
- **Committed on purpose** (no fresh harvest/download needed to deploy): `public/sheets/harvested/` (~750 files, 44 MB), `public/soundfonts/*.sf2` (**Git LFS**, ~208 MB; run `git lfs install` + `git lfs pull` on fresh clones/servers) + `soundfonts/manifest.json`, `data/harvest-state.json`. Still gitignored: `public/sheets/index.json` (rebuilt at server start / by `build-all`), `public/sheets/community/` (user content), `data/*` (db, certs, logs, caches), `dist/`, `android/`, `build/`, `media-out/`.
- **Container data is persistent (owner):** see DEVELOPER.md "Persistent containers" for the volume model (`data`, `community`, `live`, `soundfonts`) and the procedure to drop Git LFS after the first deploy.
- **LFS bandwidth:** GitHub free LFS is 1 GB storage + 1 GB/month bandwidth; every clone/deploy that pulls LFS downloads ~208 MB. If that becomes a problem, convert the SF2s to compressed SF3, or host them on a CDN/bucket and point `API_BASE`/manifest at it.
- Cloudflare-protected sites (CPDL) cannot/should not be crawled; only adapters whose robots.txt/licence were verified are enabled (Mutopia, Open Hymnal).
- VST plugins cannot run in a browser → SoundFonts are the supported way to change the sound.

- **Deploy error "Cannot find package 'dotenv'"** = a container started without `npm ci --omit=dev` (the image bakes no npm). Every container needs the install step; the image ENTRYPOINT (`deploy/run-steps.sh`) now does it for web and harvester. If you override the entrypoint with your own script, run `npm ci --omit=dev` in each container before `node server.js` / `node scripts/harvest/worker.js`.

## 6b. Is re-running the scripts the same as the committed data?
- **SoundFonts:** yes — fixed download URLs; `soundfonts.config.json` records each bank's SHA-256 and `fetch-soundfonts.js` / `check-assets.js` report "identical" or "upstream changed". (GeneralUser GS is fetched from the author's `main` branch, so it could change upstream; the two FreePats archives are version-dated and stable.)
- **Hymns (Open Hymnal):** deterministic for the pinned 2026.11 edition files (cached); if the site retires those file names the adapter fails until the names in `openhymnal.js` are updated.
- **Mutopia:** NOT identical over time — the catalogue grows, the first run is capped at 400 new pieces per adapter, and files carry an `addedAt` timestamp. The committed snapshot is the reference. Running `npm run harvest` on the committed tree is idempotent (existing files are skipped) and only adds new pieces.
- Difficulty labels come from heuristics in code; re-running `harvest:reclassify` with changed thresholds relabels everything.

## 6c. Recent mic/wake work (unverified on real hardware)
- Wake lock (`ui/wake.js`) and chord-aware detection (`expectedNow` -> `mic.expectedFn` -> `detectNotes(opt.expected)`) are unit-tested with synthetic spectra only. Verify on a real tablet + acoustic piano; tune `prominence*0.6`, `minDb-8`, the +4 dB onset and the 1.5 s big-chord forgiveness if needed.

## 7. Backlog / ideas (not done)
- **Transcriber accuracy:** `cleanFrame` defaults were tuned by eye on ONE 58 s clip (no ground truth; pixel-reading a visualizer video fails because it zooms/pans). Next: a MIDI + matching-audio benchmark for a real F1, then an ML model (Basic Pitch) behind `transcribe()`. Reference test audio is NOT in the repo (copyrighted); ask the owner for a public-domain recording.
- **More effects ideas (Pianovera-style, own code):** lighting looks (cinematic/studio), a "line + notes" score layout, learn-in-sections mode, MP4 export of the falling view (reuse `npm run media` capture), auto-zoom of the keyboard range.
- **Verify on real devices:** tablet/phone mic (tune `Mic.sens`, `detect.js` thresholds `minDb`/`prominence`), APK on a phone/emulator, itch embed mic, Docker run, MIDI keyboard.
- Google/itch OAuth: needs `GOOGLE_CLIENT_ID` / `ITCH_CLIENT_ID` in `.env`; itch-in-iframe and Electron/Capacitor sign-in flows are not designed (redirect URI is origin-based).
- More harvest sources (only after verifying robots + licence per source): OpenScore (CC0 MusicXML — needs MusicXML zip/`.mxl` reader), Wikimedia Commons PD scores, IMSLP PD works with machine-readable licence. Hymns: `Hymns for 'beginner'` currently all intermediate (4-part).
- Sheet image/PDF → lesson is IMPLEMENTED (functions/omr.js, routes/omr.js) but needs Audiveris installed on the server (`AUDIVERIS_CMD`); NOT verified against a real Audiveris run (tests use a fake engine). Still open: **voice separation** (Demucs) for audio import; ML transcriber (Basic Pitch) behind `transcribe()`.
- DONE in 0.17.0: .mxl import, engraver key sig/rests/beams/ties (still no multi-voice per staff, tuplets, slurs, dynamics; or adopt VexFlow).
- DONE in 0.17.0: report/delete/profile/admin queue and run-token timing. Still open: full input replay anti-cheat, avatars.
- Sign Windows exe (needs a code-signing cert). Play: build script done (`npm run keystore`, `npm run build:apk -- --release`); you still need a Play Console account + the listing. iOS via PWA only.
- Hand-authored starter sheets are simplified; real hymn tunes now come from Open Hymnal.
- `harvest:check` expects ≥100 licensed sheets (currently satisfied).

## 8. How to resume in a fresh session
1. `git pull` (+ `git lfs pull`), `npm install`, `npm test`, `npm start`. Sheets and SoundFonts are already in the repo; `npm run harvest` / `npm run soundfonts` are only for adding NEW content (then commit the results).
2. Read `CLAUDE.md` (rules), this file, `docs/GUIDELINES.md` (decisions), `FEATURES.md` / `CHANGELOG.md`.
3. Pick from §7, implement, add tests, update docs (FEATURES, CHANGELOG, GUIDELINES, help page text in `public/js/ui/help.js`, this file), run `npm test`, run `npm run media` if the UI changed, commit + push.
4. For UI verification use the in-app browser against http://localhost:3019 (hard-reload after edits).

## 9. Change log of this doc
- 2026-12-04: free play, sustain indicator, chord shortcut.
- 2026-12-03: neon embers effect/background and transcriber `cleanFrame` (tuned on one clip, no ground truth; see GUIDELINES). Backlog: ML transcriber (Basic Pitch), a MIDI+audio benchmark.
- 2026-12-03: notes strip overlay (♫ toggle, engine/strip.js). Not visually verified in a browser yet (pane could not reach localhost); check layout vs HUD/fab on small screens.
- 2026-12-01: 0.17.0 backlog sweep (mxl, engraver, moderation/profile, anti-cheat timing, hymn levels, Play release build). NOT done: voice separation/ML transcriber (needs models), new harvest sources (licence checks), Windows code signing (cert), OAuth in embeds (design), real-device checks.
- 2026-12-01: sheet PDF/image import (OMR via optional Audiveris), CHANGELOG 0.16.0.
- 2026-12-01: created after phases 0–9 + hymns/recording/Docker work (CHANGELOG 0.13.0).
