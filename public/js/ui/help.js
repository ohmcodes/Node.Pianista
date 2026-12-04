export function renderHelp(view) {
  view.innerHTML = `<div class="help" style="max-width:780px">
  <h1>Help &amp; how-to</h1>
  <h2>Play a lesson</h2><ul>
    <li>Pick a sheet in the <b>Library</b>. Notes fall toward the keyboard; play each note when it reaches the line.</li>
    <li><b>Wait mode</b>: the song pauses until you play the right note(s). <b>Play along</b>: it keeps going and grades your timing as Perfect / Good / Bad / Missed.</li>
    <li>Tap <b>Start</b>, then <b>Enable microphone</b> and play your real piano or keyboard near the device. No piano? Tap the on-screen keys.</li>
  </ul>
  <h2>Microphone</h2><ul>
    <li>Works with the tablet/phone mic, a PC mic, or a USB-C / external mic — choose it in the device list.</li>
    <li>Needs HTTPS (or localhost). If notes are missed, raise <b>Sensitivity</b>; if random notes trigger, lower it. Keep the app's own sound off (turn off <b>Backing sound</b>) so it does not hear itself.</li>
    <li>Chords: all notes of the chord must be played together.</li>
  </ul>
  <h2>Practice options</h2><ul>
    <li><b>Hands</b>: both, right only (the melody/"voice"), or left only (chords/bass). The other hand plays itself as backing.</li>
    <li><b>Check</b>: <i>Pitch</i> needs the right notes; <i>Rhythm only</i> just needs you to play at the right moment.</li>
    <li>For a dark neon look pick Effect style "Rising embers + neon line" and Background "Neon embers (dark)", then set the hand colours to red.</li>
    <li>The ♫ button on the stage shows a sheet-music strip on top: a playhead sweeps right across two bars at a time.</li>
    <li>Speed, note letters / Do-Re-Mi / off, key colors and hit effects are all toggleable.</li>
  </ul>
  <h2>Microphone on a tablet / phone</h2><ul><li>Browsers only allow the mic on <b>https://</b> or localhost. Run <code>npm start</code> on your PC and open the <b>https://&lt;pc-ip&gt;:3020</b> address it prints on the tablet (accept the certificate warning once). Plain <code>http://ip:3019</code> cannot use the mic.</li></ul>
  <h2>Create your own sheets</h2><ul>
    <li><b>Create</b> opens a blank piano roll (or edit any sheet - it forks a copy). Click to add notes, drag to move, drag the right edge to resize, right-click to delete. Blue = right hand (melody/voice), orange = left hand (chords).</li>
    <li>Select a note to type a <b>lyric</b>. Lyrics show on the falling notes and in print.</li>
    <li><b>Print / PDF</b> makes an engraved staff sheet; choose "Save as PDF" in the print dialog.</li>
    <li><b>Share to community</b> (sign in first) publishes it for everyone; pick a license and confirm you have the right to share it.</li></ul>
  <h2>Sounds (SoundFonts)</h2><ul><li>Pick <b>Sound</b> in the player, editor or composer: the built-in piano, the free grand / upright / 128-instrument banks installed on the server (<code>npm run soundfonts</code>), or add your own <b>.sf2</b> file. VST plugins cannot run inside a web page, so SoundFonts are the way to change the sound.</li><li>The first load of a big bank takes a moment; it is cached afterwards. Credits and licenses show under the selector.</li></ul>
  <h2>Import</h2><ul><li><b>Import</b> accepts MIDI, MusicXML, audio and video. Audio is transcribed on your device (beta: best for one clear piano) - always check and clean it in the editor. You can also <b>record yourself</b> playing a memorized piece and turn it into a lesson.</li><li><b>Sheet PDF or photo</b> (png/jpg): read by the server with optical music recognition when the host has it installed (about 1-2 minutes). Always check the result in the editor.</li></ul>
  <h2>Game &amp; leaderboards</h2><ul><li>Open <b>Game</b> for the daily challenge and quick picks, or press <b>Play as challenge</b> on any sheet. Challenges play along in real time; Perfect/Good/Bad/Missed, combos and speed set your score. Sign in to appear on the leaderboards.</li></ul>
  <h2>Listen &amp; mute</h2><ul><li><b>▶ Listen</b> plays the whole sheet by itself so you can hear it first.</li><li><b>Mute my key sounds</b> stops the app from sounding the keys you press, so you only hear your real piano (turned on automatically when the microphone starts).</li></ul>
  <h2>Compose &amp; export</h2><ul><li><b>Compose</b>: add tracks, pick an instrument per track, click the grid to add notes. <b>Record</b> captures your playing (mic or MIDI keyboard) into the selected track. Export <b>MP3 / WAV / MIDI</b>, or <b>Make lesson</b> to practice and share it.</li></ul>
  <h2>Free play, sustain &amp; chords</h2><ul><li><b>Free play</b> (menu): play touch / PC keys / MIDI / mic with rising bars and effects. Choose keyboard size (88, 76, 64, 61, 49, 37, 25), left/right colors, sound and background; <b>● Record</b> then play back, download MIDI or make a lesson.</li><li><b>Sustain</b>: a MIDI pedal keeps notes ringing and a yellow badge shows while it is down. In Free play hold Space or 🦶.</li><li><b>Chord shortcut</b> (Play screen): press just one key of a chord and the whole chord counts. Wrong keys never cost points.</li></ul>
  <h2>Playing on a tablet screen</h2><ul><li>Tap several keys at once for chords, hold a key to sustain it, slide a finger to glide. A USB / Bluetooth MIDI keyboard works too (Chrome/Edge).</li></ul>
  <h2>Christmas &amp; worship</h2><ul><li>Use the <b>🎄 Christmas</b>, <b>🙏 Worship hymns</b> and <b>✝ Easter</b> buttons in the Library. The hymns are public-domain four-part settings (soprano/alto = right hand, tenor/bass = left), first verse only. Modern worship songs are copyrighted and cannot be included.</li></ul>
  <h2>Record yourself</h2><ul><li>In <b>Create</b> and <b>Compose</b> press <b>● Record</b> and choose <b>Real piano (microphone)</b> or <b>Keyboard (PC keys or MIDI)</b>. After a 4-beat count-in your playing is written into the selected track.</li></ul>
  <h2>Keyboard &amp; MIDI</h2><ul><li><b>PC keyboard</b> (3 rows, default): <b>low</b> Z X C V B N M, <b>mid</b> A S D F G H J, <b>high</b> Q W E R T Y U = C D E F G A B in three octaves; hold <b>Shift</b> for a sharp. Prefer black keys on the keyboard? Switch <b>PC keys</b> to <i>2 rows with black keys</i>. <code>[</code> and <code>]</code> move all rows one octave down/up and the current octaves are shown on screen. Works in the player, editor and composer.</li><li><b>MIDI keyboard</b>: plug in (USB or Bluetooth) and play — Chrome, Edge and Android Chrome support it. In <b>Create</b>, tick <b>Step input</b> to type notes with the PC keyboard or MIDI keyboard (Space = rest, Backspace = back).</li></ul>
  <h2>Piano roll view</h2><ul><li><b>Size</b> (60–100%) and <b>Keys</b> (88/61/49/37) decide how many keys you see. Pan with the ✋ button, Space-drag or middle mouse; zoom with ctrl+wheel or pinch; <b>Fit</b> jumps to your notes.</li></ul>
  <h2>Full screen</h2><ul><li>Use the ⛶ button on the stage; ☰ hides or shows the settings panel.</li></ul>
  <h2>Progress &amp; ratings</h2><ul><li>Stars and best scores save on this device (guest). Click the stars on a sheet to rate it.</li></ul>
  <h2>Coming next</h2><p class="muted">Sheet editor, multi-track composer with MP3 export, mini-game leaderboard, import from MIDI/MusicXML/audio, accounts and community sharing. See FEATURES.md.</p>
  </div>`;
}
