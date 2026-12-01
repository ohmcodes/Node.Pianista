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
    <li>Speed, note letters / Do-Re-Mi / off, key colors and hit effects are all toggleable.</li>
  </ul>
  <h2>Progress &amp; ratings</h2><ul><li>Stars and best scores save on this device (guest). Click the stars on a sheet to rate it.</li></ul>
  <h2>Coming next</h2><p class="muted">Sheet editor, multi-track composer with MP3 export, mini-game leaderboard, import from MIDI/MusicXML/audio, accounts and community sharing. See FEATURES.md.</p>
  </div>`;
}
