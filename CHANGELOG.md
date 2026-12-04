# Changelog

## Unreleased
- Fix: **volume did almost nothing** (the master volume sat before the compressor, which squashed the level back up). The volume now sits after the compressor, so the slider and the MIDI volume knob really change loudness on every screen.
- **Tremolo** effect (pulsing volume, depth + speed sliders in the Sound box on every screen, remembered) and two MIDI knob actions "Tremolo depth" / "Tremolo speed" - bind your keyboard's "live transpose" knob to Tremolo if that is what it is meant to do.
- Sustain: when the pedal is released in Auto sustain mode the notes still get their short auto tail instead of being cut.
- Recording (Create / Compose) waits for a SoundFont that is still loading and announces which sound it records with, so it never starts on the built-in piano by accident.
- **MIDI hotkeys on every screen**: one global MIDI connection (hotkeys work on the Library, Game, Help… too) and a **🎛 header button** that opens the mapper anywhere; it shows the last MIDI message so you can see what each control sends. Bindings you make for a screen's actions are saved and work on that screen.
- 37 bindable actions: transport (record, play/pause, stop, restart, listen, play back), **loop set L / set R / clear**, previous/next **track** and **sound (patch)**, knobs for **volume, speed, zoom, vertical zoom**, **octave** and **live transpose** (up/down knob, endless encoder or buttons; applies to every MIDI note), sustain pedal button, auto sustain, **attack / decay / release / filter cutoff / resonance** (SoundFont sounds, via standard MIDI controllers), and mode / hands / effect / background / keyboard size / mic toggles.
- Fix: **sliders could not reach min / max** (the generic input style gave every range slider 10 px side padding and a border, so the ends were dead zones); sliders now use the full track and the accent color.
- Free play: **Sustain mode** selector at the top of the panel (hold / auto / toggle / off), kept in sync with the Keys box and the Backslash hotkey.
- Editor/Composer: **V-Zoom** slider and Alt + mouse wheel (or Ctrl+Shift + wheel) zoom the piano roll vertically (40-400%, remembered), independent of the horizontal Zoom and the Size setting.
- Editor/Composer loop: drag across the scrub ruler to mark a loop range (blue start + orange end marker, shaded band); drag either marker to adjust; Play loops that section; a plain click on the ruler clears the loop and sets the start.
- Black keys now show their note name too (C#, Re#…) on the keyboard, like the white keys.
- Big-screen layout (1500 px and wider, e.g. a 49" ultrawide): Play, Free play, Create and Compose use the full window width; the stage grows taller (up to 74% of the height), the side panel widens and its text scales, keys get taller. Other pages (library, help) widen to 1700 px.
- **MIDI hotkeys** ("MIDI hotkeys…" button in the Keys box on every screen): MIDI-learn any key, pad, button or knob of your MIDI device to Record, Play/pause, Stop, Restart, Listen, Play back, Volume or Auto sustain. Bindings are saved; a bound key no longer plays its note; volume defaults to CC7. `audio/midimap.js`.
- MIDI volume (CC7, the volume knob/fader on a keyboard) sets the app volume on every screen, moves the Volume slider and shows a short "Volume N%" message.
- SoundFonts: a downloaded bank is kept on the device (Cache Storage, plus memory) and re-used when you switch sounds back and forth; it is only downloaded once (truncated / Git-LFS-stub files are never cached).
- Player: chords are strict by default again: all keys of a chord must be struck together (within 0.5 s), keys pressed one after another no longer add up. The one-key shortcut is now an optional "Chord cheat (1 key)" checkbox, off by default.
- Server startup removes Git LFS stub SoundFonts and downloads the missing (non-big) banks itself (`SOUNDFONT_AUTOINSTALL=0` to disable), so a volume seeded without `git lfs pull` heals on restart.
- Sustain: new **Auto sustain** mode for keyboards without a pedal (released keys ring ~1.5 s; a real MIDI pedal still adds to it) with the **Backslash** hotkey to switch it on/off on any screen. The stage pill / badge shows "AUTO SUSTAIN" while the mode is on.
- Sustain: new **Auto sustain** mode for keyboards without a pedal (released keys ring ~1.5 s; a real MIDI pedal still adds to it) with the **Backslash** hotkey to switch it on/off on any screen. The stage pill / badge shows "AUTO SUSTAIN" while the mode is on.
- SoundFont install is now open to any signed-in user (big banks too, since they download to the server, not via LFS); `SOUNDFONT_INSTALL=users|admin|off`. Profile page shows your user id (for ADMIN_USER_IDS).
- **Free play** screen (`#/free`, nav "Free play"): just play with touch, PC keys, a MIDI keyboard or your own piano through the mic. Keyboard sizes 88/76/64/61/49/37/25, rising bars + hit effects on every key, backgrounds, left/right split with separate white/black key colors, SoundFont picker, volume, and a Record button (play back, download .mid, or make a lesson in the editor).
- **Sustain indicator everywhere**: MIDI sustain pedal (CC64) is now honored by the sound engine (keys keep ringing) and shown as a "Sustain" pill on the stage (player, game, free play, also in full screen) and as a badge on the editor/composer. Free play also has Space and an on-screen hold-pedal.
- Player: **Chord shortcut** (panel checkbox, on by default, off in challenges): in Wait and Play-along modes, pressing just one key of a multi-key chord counts for the whole chord and the other notes sound by themselves. Wrong keys never cost score, combo or accuracy (now covered by tests).
- Live-site SoundFont installer: Sound picker > "Get more sounds" lists catalog banks not yet on the server; the admin (ADMIN_USER_IDS) clicks Install and the server downloads, unpacks and registers the bank in its soundfonts volume (no git/LFS needed). `GET /api/soundfonts/catalog`, `POST /api/soundfonts/install/:id`; `functions/soundfonts.js` is shared with `npm run soundfonts`. Dockerfile now installs `libarchive-tools` (bsdtar) for .7z/.xz archives.
- Editor/Composer: scrub ruler along the top of the piano roll. Click or drag it to set the play-start marker; dragging during playback jumps there.
- 8 more CC0 SoundFonts (FM e-piano, honky-tonk piano, church/drawbar/rock organ, classical guitar, concert harp, tubular bells; ~150 MB, FreePats). Add more by appending to `scripts/soundfonts.config.json` and running `npm run soundfonts`, or let users upload their own .sf2 in the sound picker.
- Sound picker explains the Git LFS stub error ('vers' header) instead of a cryptic SoundFont message.
- New hit effect "Rising embers + neon line" and background "Neon embers (dark)": embers drift up off the hit line, the hit line becomes a flickering jagged neon glow that flares on every hit (inspired by neon falling-note videos; own code, no assets).
- Audio transcriber: per-frame cleanup (`cleanFrame`) drops overtone ghosts, semitone leakage and caps polyphony. On a 58 s solo-piano clip: 569 -> 365 notes, average simultaneous notes 7.3 -> 4.2, max 14 -> 8, notes at C6+ 183 -> 70.
- Player: toggleable notes strip (♫ button on the stage, remembered). A grand staff overlay on top of the falling notes; the playhead sweeps left to right across two bars, then the next page appears. Notes turn green/red as you hit/miss them (engine/strip.js).

## 0.17.0 — Backlog sweep
- Import: compressed MusicXML (.mxl) read in the browser (shared/zip.js, DecompressionStream, no library).
- Engraver (print/PDF): key signatures (from sheet.key or estimated), time signature, rests, beams, ties across barlines, accidentals only when needed (naturals, per-bar reset).
- Community: report button (3 distinct reporters auto-hide a sheet into public/sheets/_hidden), delete-my-sheet in the library, profile page (#/profile: stats, rename, my sheets, admin queue via ADMIN_USER_IDS).
- Challenge anti-cheat: server-issued run token + minimum run time (0.6 x song length / speed); SCORE_SECRET / SCORE_MIN_RATIO env.
- Hymns: difficulty now graded by rhythm density, voices per hand and range (67 beginner, 204 intermediate, 48 advanced) instead of all intermediate.
- Android: `npm run keystore` and `npm run build:apk -- --release` produce a signed .aab for Play (verified with a throwaway key).

## 0.16.1 — Responsive layout + itch page theme assets
- Phone/tablet CSS: header wraps with a scrollable nav row, grids use minmax(0,1fr), no horizontal overflow at 320-768 px (`node scripts/media/overflow-check.js`).
- `npm run media` now makes itch theme images: horizontal banner 1920x480, background and embed background 1920x1080, animated cover GIF 630x500, screenshot GIF 640x360 (all under 3 MB) and a theme color table in itch/DESCRIPTION.md.

## 0.16.0 — Sheet PDF / photo import (OMR)
- Import accepts PDF, PNG, JPG, TIFF of a piano score. The server runs the optional Audiveris CLI (`AUDIVERIS_CMD`), returns MusicXML and the browser converts it like a normal MusicXML import. New `GET /api/omr/status`, `POST /api/omr` (raw bytes, magic-byte sniffing, 20 MB cap, one job at a time, 20/hour/IP). Without Audiveris the page explains and suggests MIDI/MusicXML.

## 0.13.3 — Entrypoint installs dependencies
- Image ENTRYPOINT runs deploy/run-steps.sh (skips npm ci when node_modules is current) so every container, including the harvester, installs prod deps before starting; fixes "Cannot find package 'dotenv'" on deploy.

## 0.15.0 — Finger numbers
- Player setting "Fingers: Show 1–5": white badges on falling notes and on the key you must press. Fingering is computed automatically (engine/fingering.js: chord spreads + a small dynamic program for melodies, left hand mirrored); a note's own `f` field (1-5) overrides it.

## 0.14.1 — Wake lock fallback (iPad/iPhone/http)
- Screen Wake Lock only exists on https/localhost, so over http://<ip> (and on older iOS) nothing happened. Fallback: a muted looping mp4 (public/assets/nosleep.mp4) started on first tap. On iPad use the https:// address (port 3020) for the real lock (iOS 16.4+) and for the mic.

## 0.14.0 — Wake lock + better chords on a real piano
- Screen stays on while the app is open (Screen Wake Lock, re-acquired after tab switches / first tap).
- Mic: notes the lesson is waiting for get a lower detection bar and keep expected octaves; onset = +4 dB over the last ~6 frames (catches re-struck/held notes); wait window 700 ms; a big chord (4+ notes) with one masked key is accepted after 1.5 s.

## 0.13.2 — Persistent volumes
- Compose volumes (data/community/live/soundfonts), `HARVEST_OUT`, existence-based harvest dedupe, live `/sheets/index.json`, SoundFont checksums + `check-assets.js` (detects LFS pointer stubs), documented LFS removal.

## 0.13.1 — Committed assets
- Harvested sheets, SoundFonts (Git LFS) and harvest state are tracked in git; runtime steps reduced to `npm ci`; build-all rebuilds the index itself.

## 0.13.0 — Hymns, recording, deploy
- Open Hymnal adapter (322 public-domain hymns/carols; stanza detection, 88 bpm, difficulty by speed/range), genre chips, worship/easter genres; shared Recorder (mic or keyboard) in Create + Compose; lean Dockerfile + deploy/runtime-steps.txt.

## 0.12.1 — Key feedback
- Pressed keys light up in Create and Compose; keyboard layout/octave panel moved above the roll.

## 0.12.0 — Media automation
- `npm run media` (Playwright + ffmpeg-static): screenshots (desktop/light/phone), demo mp4 + gif, itch cover/banner/social images, itch DESCRIPTION.md with butler commands, README gallery + features sync. 3-row PC keyboard + octave toast, lettered/zoomable roll keyboard.

## 0.11.0 — Packaging + input
- itch zip / Electron portable exe / Android APK builds, Caddy sample, developer + user docs; piano-roll size/keys/pan/zoom; PC keyboard + MIDI input everywhere; step input.

## 0.10.0 — Live settings
- A-B loop, PWA manifest + service worker + icons, hands/mode changes apply instantly, readable dimmed notes with outlines, new black-key hand colors, unique header theme button id, sound picker layout.

## 0.9.0 — SoundFonts
- Vendored SpessaSynth, SoundFont picker (player/editor/compose), fetch script + licenses manifest, real-time capture export for SoundFont mixes, muted badge (auto-mute is session-only), syntax test for all JS files.

## 0.8.0 — Feedback
- More hit effects + combo banners, metronome, backing modes, real hear-only-my-piano mute (master gain), volume persisted.

## 0.7.0 — Import
- MIDI/MusicXML/audio/video import, record-to-lesson, offline transcriber, 9 background effects, volume, black-key hand colors, icon theme toggle + colored accent dropdown, Pianista branding, favicon.

## 0.6.0 — Game
- Challenge mode + daily challenge + leaderboards (scores API with plausibility caps), Listen (full demo playback), mute-my-key-sounds, colored accent circles, readable dropdowns.

## 0.5.0 — Compose + touch
- Compose studio with MP3/WAV/MIDI export, instruments, recording; multi-touch/hold on-screen keyboard; Web MIDI input.

## 0.4.0 — Editor
- Piano-roll sheet editor, staff engraver + print/PDF, community publish API, lyrics shown on falling notes, fullscreen + hide panel, HTTPS dev server for LAN microphone.

## 0.3.0 — Accounts
- node:sqlite database, Google/itch/guest sign-in, progress sync, community ratings + comments, API tests.

## 0.2.0 — Harvester
- Moving animated stage background (toggle in the panel).
- Dependency-free MIDI reader + MIDI->lesson converter (`functions/midi.js`), Mutopia adapter, incremental daily harvest with checkpointing, library "New" filter, tests.

## 0.1.0 — Core player
- Scaffold (Express on 3019, Docker, env example, CLAUDE.md), starter library, falling-notes player, mic detection, themes, help, harvester skeleton.
