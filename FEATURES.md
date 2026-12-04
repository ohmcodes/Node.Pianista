# Features

## Done
- MIDI hotkeys (MIDI learn) for Record / Play / Stop / Restart / Listen / Play back / Volume / Auto sustain; CC7 = app volume
- Sustain modes hold / toggle / auto (Backslash hotkey) / off; chord cheat is optional, chords strict by default; note names on black keys
- Loop range on the Create/Compose scrub ruler; vertical zoom (V-Zoom, Alt+wheel)
- SoundFonts cached on the device; big-screen (ultrawide) layout for work screens
- Free play screen: any keyboard size (88-25), touch / PC keys / MIDI / mic input, rising bars + effects, backgrounds, left/right + black-key colors, SoundFonts, recorder (MIDI / lesson), sustain pedal.
- Sustain pedal indicator on every screen; MIDI CC64 sustains the sound.
- Player chord shortcut: one key completes a chord; wrong keys are free.
- Falling-notes player with on-screen keyboard (tap keys to play)
- Wait-for-me and Play-along modes; Perfect / Good / Bad / Missed judging, combo, score, 1-5 star result
- Microphone note detection (chords supported), device picker (PC / tablet / USB-C), sensitivity, rhythm-only check
- Hands: both / right (voice) / left (chords); backing sound toggle
- Neon look: "Rising embers + neon line" hit effect and "Neon embers (dark)" background
- Notes strip: toggleable grand-staff overlay with a playhead moving to the right (♫ button)
- Toggles: letters / Do-Re-Mi / off, speed, key colors, hit effects
- Built-in acoustic piano synth
- Library: 15 starter sheets (public domain / original), search, genre/level/hands filters, personal star ratings, local progress
- Moving background (drifting aurora glows + parallax stars, pulses on hits; toggleable)
- Dark/light theme with accent color dropdown
- Accounts: guest (local), Google, itch.io sign-in (needs client IDs in .env); Bearer-token sessions; progress syncs to the account (max-merge, offline-safe)
- Community ratings (average shown on cards) and per-sheet comments
- Sheet editor (#/edit): blank template or fork any sheet; piano-roll with draggable/resizable notes, hand colors, snap, zoom, note letters, lyrics; preview playback; save on device, import/export JSON
- Print / save as PDF: engraved grand staff (noteheads, stems, ledger lines, lyrics, optional letter names)
- Share to community (signed in): validated, license required, owner-only updates; shows in the library with creator
- Full-screen button and hide-panel button in the player (iOS fallback included)
- LAN HTTPS (self-signed) so tablets/phones can use the microphone: https://<pc-ip>:3020
- Compose studio (#/compose): multi-track piano roll, 7 built-in instruments per track, volume/mute/solo, record from mic or MIDI keyboard with count-in, export **MP3 / WAV / MIDI**, "Make lesson" to turn tracks into a right/left-hand practice sheet
- Tablet-as-piano: multi-touch chords, held notes that sustain, finger glide across keys; USB/Bluetooth MIDI keyboard input (Web MIDI)
- Game: challenge mode (play-along with fixed rules, speed multiplier), daily challenge, quick picks, per-sheet and global leaderboards (server, signed-in)
- Listen button: the whole sheet plays itself without stopping (both hands) as a demo
- "Mute my key sounds": hear only your own piano (auto-enabled with the mic)
- Accent color picker as colored circles
- Import (#/import): MIDI, MusicXML (.musicxml/.xml/.mxl), sheet PDF/photo (server OMR via optional Audiveris), Pianista JSON, audio/video (beta offline transcriber, optional vocal reduction, tempo guess) and record-yourself-to-lesson
- 9 animated stage backgrounds (aurora, warp, synthwave, waves, fireflies, floating notes, equalizer, mix) that react to tempo and hits
- Volume slider; separate left/right colors for black keys; icon theme toggle; colored accent dropdown
- 8 hit-effect styles (sparks, ripples, fireworks, light beam, confetti, shockwave, stars, mix) scaled by Perfect/Good/Bad, red miss flash, combo milestone banner every 10
- Backing selector (other hand / metronome / both / off); "Hear only my piano" now mutes everything the app plays (Listen still plays)
- SoundFonts: free banks (Yamaha Disklavier Pro grand, Kawai upright, GeneralUser GS 128 instruments, FM e-piano, honky-tonk, 3 organs, classical guitar, harp, tubular bells (all CC0); Salamander grand with --all) via `npm run soundfonts`, plus admin one-click "Get more sounds" install on the live server, plus upload your own .sf2 (kept on the device); used in the player, editor and composer. (Real VST plugins cannot run in a browser.)
- Practice loop (A-B repeat), installable PWA with offline support (network-first service worker), generated icons
- Settings apply live while playing (switching hands mid-song re-requests the notes of the hand you now play)
- Piano roll view controls: size 60/65/75/80/100%, key range 88/61/49/37, pan (hand tool, Space-drag, middle mouse), ctrl+wheel and pinch zoom, Fit to notes
- PC keyboard as a piano (player, editor, composer) and Web MIDI keyboards; **Step input** (type notes with keys/MIDI), record to a track from PC keys or MIDI
- Builds: itch.io HTML5 zip, Windows portable .exe (Electron), Android debug APK (Capacitor), all talking to pianista.ohmcodes.com
- PC keyboard in 3 rows (low Z-M, mid A-J, high Q-U, Shift = sharp) or the classic 2-row layout with black keys; on-screen octave announcement for [ ] and a live octave readout
- Keys light up in the Create/Compose roll keyboard (and its row) while you press PC / MIDI keys; the PC-key layout + octave panel sits above the roll
- Piano-roll keyboard shows every key letter and grows with Size (60-200%)
- Media automation: `npm run media` regenerates screenshots, demo video + GIF, itch.io cover/banner/page text and the README gallery from the live app
- **Holiday and worship music**: ~320 public-domain hymns and carols from the Open Hymnal Project (Silent Night, Joy to the World, O Come All Ye Faithful, The First Noel, Away in a Manger, Amazing Grace, Holy Holy Holy, It Is Well…) imported as 4-part lessons (first stanza only), with Christmas / Worship / Easter quick filters
- Create and Compose recording in two modes: **real piano (microphone)** or **keyboard (PC keys / MIDI)**, 4-beat count-in, quantized to the snap
- Lean Docker image: only `npm ci` runs at container start (`deploy/runtime-steps.txt`); ~770 sheets, SoundFonts (Git LFS) and harvest state are committed, so no fresh harvest/download is needed
- Help page, footer with GitHub + donation links
- Daily incremental sheet harvester (separate worker, resumable, polite rate limit) with a **Mutopia Project** adapter: solo-piano MIDI -> lessons (auto hands split, auto difficulty), per-sheet license + source attribution, "New" badge and "Added today / this week" filter

## Planned (see plan)
Harvester adapters (>=100 free sheets), accounts (Google/itch/guest) + community sharing/comments, sheet editor + print/PDF, multi-track composer with MP3 export, mini-game + leaderboard, MIDI/MusicXML/audio import, SoundFont library, Electron/APK/itch builds, media automation.

- Profile page, report/delete community sheets, moderation queue, timed challenge scores, engraver with key signatures/rests/beams/ties, graded hymn difficulty, Play Store release build script
