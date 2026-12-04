# Pianista — user guide

See the in-app **Help** page for the always-current version. Quick tour:

1. **Library**: pick a sheet (search, genre, level). Rate it with the stars.
2. **Play**: notes fall onto the keyboard. *Wait for me* pauses until you play the right notes; *Play along* keeps going and scores Perfect / Good / Bad / Missed. Turn on the **microphone** to play a real piano, or use the on-screen keys (multi-touch), your **PC keyboard** (Z S X D C V G B H N J M / Q 2 W 3 E R 5 T 6 Y 7 U, `[` `]` for octave) or a **MIDI keyboard**.
3. **Hands / Backing**: practise one hand while the other plays itself; add a metronome; **Hear only my piano** silences the app; **Listen** plays the whole piece; **Loop A/B** repeats a hard bar.
4. **Create**: draw notes on a piano roll (or type them with the keyboard — *Step input*), add lyrics, print/save PDF, share to the community.
5. **Compose**: several tracks with different instruments, record yourself, export MP3 / WAV / MIDI.
6. **Import**: MIDI, MusicXML, audio/video, or record yourself playing a memorized piece.
7. **Game**: daily challenge and leaderboards.
8. **Sound**: choose a SoundFont (grand piano, upright, organs, e-piano, guitar, harp, bells, 128 instruments) or add your own `.sf2`.

## Free play
Open **Free play** in the menu. Play with the on-screen keys (multi-touch), your PC keyboard (Z/A/Q rows, `[` `]` change octave), a MIDI keyboard, or enable the microphone to see what you play on a real piano. Pick the **keyboard size** (88, 76, 64, 61, 49, 37, 25), the **left/right split** and the four key colors, the **effect**, **background** and **sound**. **● Record** starts with your first note; stop to play it back, download a .mid, or **Make lesson** to open it in the editor. The microphone shows notes but never plays them (it would feed back).

## Sustain pedal
A MIDI sustain pedal keeps notes ringing and a yellow **Sustain** badge shows while it is down (everywhere). In Free play you can also hold **Space** or the 🦶 button.

Choose the **Sustain** mode in the Keys box: **auto** (no pedal needed: notes ring a moment after you let go; press the **Backslash** key to switch it on/off on any screen), **hold** (pedal works while pressed), **toggle** (press once = on, again = off) or **Off** (notes stay short even if you hold the key).

## Vertical zoom (Create / Compose)
Use the **V-Zoom** slider, or hold **Alt** and turn the mouse wheel over the roll, to make the keys and rows taller or shorter. Ctrl+wheel still zooms sideways.

## Loop a section (Create / Compose)
Drag across the strip at the top of the piano roll to mark a loop. Drag the blue (start) or orange (end) marker to fine-tune. Press Play to hear just that section on repeat. Click the strip once to clear the loop.

## Tremolo
The **Sound** box (every screen) has **Tremolo** (depth) and **Tremolo speed** sliders: the volume pulses like an electric piano. 0 = off. Bind a MIDI knob to *Tremolo depth* / *Tremolo speed* in the MIDI hotkeys dialog.

## MIDI hotkeys
Open them from the **🎛 button in the header** (any screen) or **MIDI hotkeys…** in the Keys box. The dialog shows the last MIDI message your device sent, so you can see what each knob, pad or button is. Actions include Record / Play / Stop / Restart / Listen, **Loop set start / set end / clear**, previous / next track and **sound**, knobs for volume, speed and zoom, **Octave** and **Live transpose** (an up/down knob, an endless encoder or two buttons, shifting every note you play from your MIDI keyboard), a sustain pedal button, and Attack / Decay / Release / Cutoff / Resonance for SoundFont sounds. Attack and the other shaping knobs need a SoundFont sound (not the built-in piano). Your keyboard's own split / layer, bank and mixer buttons are not part of Pianista; bind any of their buttons to an action you like.

In the **Keys** box press **MIDI hotkeys…**, click **Learn** next to an action (Record, Play/pause, Stop, Restart, Listen, Play back, Volume, Auto sustain) and press a key, pad, button or turn a knob on your MIDI device. Only actions that exist on the current screen do something. Clear removes a binding. Pads and buttons are best: a piano key you bind stops playing its note.

## MIDI volume
The volume knob or fader on your MIDI keyboard (controller 7) changes the app volume everywhere.

## Chords (Play screen)
Chords must be played together (all keys within half a second). Beginners can tick **Chord cheat (1 key)**: press just one of them and the whole chord counts; the other notes sound by themselves. Leave it unticked for strict chords (default). Wrong keys never take points away. Challenges always use strict rules.

## Finger numbers
In the player panel set **Fingers -> Show 1-5**. Each falling note and the key to press show 1 (thumb) to 5 (little finger). The numbers are suggestions computed by the app.

## Import a sheet PDF or photo
Import -> choose a PDF/PNG/JPG of a piano score. The server reads it into notes (takes 1-2 minutes). Check the result in the editor: recognition makes mistakes on blurry, skewed or handwritten scores. Needs the server to have sheet recognition installed.

## Profile, reporting and deleting sheets
Open Profile from the account button: see your stats, change your display name and delete sheets you shared. On someone else's community sheet use Report; three reports hide it until an admin reviews it. Challenge scores only count when you play a whole run with a stable connection.

## Compressed MusicXML
Import also accepts .mxl files exported by MuseScore, Finale and Audiveris.
