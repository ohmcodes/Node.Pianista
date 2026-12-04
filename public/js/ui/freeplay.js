// Free play: just play. Touch / PC keyboard / MIDI keyboard / microphone drive a falling-bar stage with hit effects,
// backgrounds, left/right (and black-key) colors, any keyboard size, SoundFonts, a sustain pedal and a recorder.
import { Stage, HIT_FX, BACKGROUNDS, optionsHtml } from '../engine/stage.js';
import { synth } from '../audio/shared.js';
import { soundPickerHtml, bindSoundPicker } from './soundPicker.js';
import { Mic } from '../mic/mic.js';
import { store } from './store.js';
import { bindKeyboardPanel, bindMidi, keyboardPanelHtml } from '../audio/pckeys.js';
import { sustain } from '../audio/sustain.js';
import { midimap, cycleSelect, setRange01 } from '../audio/midimap.js';
import { encodeMidi, download } from '../audio/export.js';
import { blankLesson, finalizeLesson } from '../shared/lesson.js';
import { esc } from './library.js';

/** Real keyboard sizes (lowest, highest MIDI note). */
export const KEYBOARD_SIZES = { 88: [21, 108], 76: [28, 103], 64: [33, 96], 61: [36, 96], 49: [36, 84], 37: [48, 84], 25: [48, 72] };
const SPLITS = [['off', 'Off (all one hand)'], [48, 'C3'], [53, 'F3'], [60, 'C4 (middle C)'], [64, 'E4'], [67, 'G4'], [72, 'C5']];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BPM = 100; // recordings become lessons at this tempo

export async function renderFreePlay(view) {
  const S = { fpSize: 61, fpSplit: 60, vfx: true, hitFx: 'mix', bgStyle: 'aurora', volume: 0.8, sens: 0.5, labels: 'letters', fpMicSound: false, colorR: '#38bdf8', colorL: '#f59e0b', colorRB: '#8b5cf6', colorLB: '#f43f5e', ...store.get().settings };
  view.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px"><div><b>Free play</b> <span class="muted">Play anything: touch, PC keys, MIDI keyboard or your piano through the microphone.</span></div></div>
    <div class="player" id="pl">
      <div class="stagewrap" id="sw"><canvas id="cv"></canvas>
        <div class="hud"><span id="hl">Free play</span><span id="hr"></span></div>
        <div class="fab"><button id="rec" title="Record what you play">●</button><button id="pedal" title="Sustain pedal: hold (or hold Space / your MIDI pedal)">🦶</button><button id="tp" title="Show / hide panel">☰</button><button id="fs" title="Full screen">⛶</button></div></div>
      <div class="panel">
        <div class="row"><button class="primary" id="recb">● Record</button><button id="pedb" title="Hold to sustain. Space on the PC keyboard and a MIDI sustain pedal work too.">🦶 Sustain (hold)</button></div>
        <label title="Auto: notes ring a moment after you let go (Backslash key toggles). Hold / Toggle: use the pedal, Space or the foot button. Off: short notes.">Sustain mode <select id="susMode" class="kb-sus"><option value="hold">Pedal: hold</option><option value="auto">Auto sustain (no pedal)</option><option value="toggle">Pedal: toggle</option><option value="off">Off (short notes)</option></select></label>
        <div id="recbox" class="muted" style="font-size:13px"></div>
        <label>Keyboard <select id="fpSize">${Object.entries(KEYBOARD_SIZES).map(([n, [a, b]]) => `<option value="${n}">${n} keys (${NAMES[a % 12]}${Math.floor(a / 12) - 1}–${NAMES[b % 12]}${Math.floor(b / 12) - 1})</option>`).join('')}</select></label>
        <label title="Keys below this note use the left-hand colors, the rest the right-hand colors">Left / right split <select id="fpSplit">${SPLITS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
        <label>Right hand <span class="row" style="gap:4px;flex-wrap:nowrap"><input id="cR" type="color" title="White keys"><input id="cRB" type="color" title="Black keys"></span></label>
        <label>Left hand <span class="row" style="gap:4px;flex-wrap:nowrap"><input id="cL" type="color" title="White keys"><input id="cLB" type="color" title="Black keys"></span></label>
        <small class="muted" style="margin-top:-6px">First swatch = white keys, second = black keys.</small>
        <label>Effect style <select id="hitFx">${optionsHtml(HIT_FX)}</select></label>
        <label>Hit effects <input id="vfx" type="checkbox"></label>
        <label>Background <select id="bgStyle">${optionsHtml(BACKGROUNDS)}</select></label>
        <label>Notes <select id="labels"><option value="letters">Letters</option><option value="solfege">Do Re Mi</option><option value="off">Off</option></select></label>
        <label>Volume <input id="volume" type="range" min="0" max="1" step="0.05"></label>
        ${soundPickerHtml()}
        ${keyboardPanelHtml()}
        <hr style="border-color:var(--line);width:100%">
        <label>Microphone <select id="dev"><option value="">Default</option></select></label>
        <button id="mic">Enable microphone</button>
        <label>Sensitivity <input id="sens" type="range" min="0" max="1" step="0.05"></label>
        <label title="Off by default: the mic would hear the app and feed back. Notes you play on a real piano are shown, not played.">App plays mic notes <input id="micSound" type="checkbox"></label>
        <div class="level"><i id="lvl"></i></div>
        <small class="muted" id="micmsg">Tap the on-screen keys, use your PC keyboard / MIDI keyboard, or enable the mic.</small>
      </div></div>`;
  const $ = (q) => view.querySelector('#' + q);

  // the stage draws from a Player-shaped object; free play has no sheet, just a running clock
  const fake = { sheet: {}, events: [], settings: { lookahead: 4 }, pos: 0, running: true, waiting: false, bps: 2 };
  const stage = new Stage($('cv'), fake);
  const pl = $('pl');

  const applyStage = () => {
    Object.assign(stage.opts, { labels: S.labels, vfx: S.vfx, bg: S.bgStyle !== 'off', bgStyle: S.bgStyle, colorR: S.colorR, colorL: S.colorL, colorRB: S.colorRB, colorLB: S.colorLB, hitFx: S.hitFx });
    stage.split = S.fpSplit === 'off' ? null : +S.fpSplit;
    synth.setVolume(S.volume); mic.sens = S.sens;
  };
  const mic = new Mic();
  const setSize = () => { const [lo, hi] = KEYBOARD_SIZES[S.fpSize] || KEYBOARD_SIZES[61]; stage.lo = lo; stage.hi = hi; stage.layout(); mic.setRange(lo, hi); };
  const bind = (id, key, type = 'value') => { const el = $(id); el[type] = S[key]; el.oninput = el.onchange = () => { S[key] = type === 'checked' ? el.checked : (el.type === 'range' ? +el.value : el.value); store.setSetting(key, S[key]); if (key === 'fpSize') setSize(); applyStage(); }; };
  bind('fpSize', 'fpSize'); bind('fpSplit', 'fpSplit'); bind('hitFx', 'hitFx'); bind('vfx', 'vfx', 'checked'); bind('bgStyle', 'bgStyle'); bind('labels', 'labels'); bind('volume', 'volume');
  bind('cR', 'colorR'); bind('cL', 'colorL'); bind('cRB', 'colorRB'); bind('cLB', 'colorLB'); bind('sens', 'sens'); bind('micSound', 'fpMicSound', 'checked');
  stage.resize(); setSize(); applyStage();

  // ---- recording (notes only, becomes MIDI or a lesson) ----
  let rec = null, take = null, playTimers = [], playing = false; // rec = {t0, open:Map, notes:[]}, take = finished notes [{t(s), d(s), midi}]
  const recBtns = () => { const on = !!rec; $('recb').textContent = on ? '■ Stop recording' : '● Record'; $('recb').classList.toggle('primary', !on); $('rec').textContent = on ? '■' : '●'; $('rec').classList.toggle('on', on); };
  const recStart = () => { stopPlayback(); take = null; rec = { t0: null, open: new Map(), notes: [] }; $('recbox').textContent = 'Recording… the clock starts with your first note.'; recBtns(); };
  const recStop = () => {
    if (!rec) return; const now = performance.now();
    for (const [m, st] of rec.open) rec.notes.push({ t: st, d: now - st, midi: m });
    const t0 = rec.t0 ?? now; take = rec.notes.map((n) => ({ t: (n.t - t0) / 1000, d: Math.max(0.05, n.d / 1000), midi: n.midi })).sort((a, b) => a.t - b.t); rec = null; recBtns(); paintTake();
  };
  const paintTake = () => {
    if (!take?.length) { $('recbox').textContent = take ? 'Nothing was played.' : ''; return; }
    const len = Math.max(...take.map((n) => n.t + n.d));
    $('recbox').innerHTML = `<b>${take.length} notes · ${len.toFixed(1)} s</b><div class="row" style="margin-top:6px"><button id="tplay">▶ Play back</button><button id="tmid">Download MIDI</button><button id="tles">Make lesson</button><button id="tdel">Discard</button></div>`;
    $('tplay').onclick = () => (playing ? stopPlayback() : playBack()); $('tmid').onclick = () => download(encodeMidi({ bpm: BPM, tracks: [{ notes: take.map((n) => ({ t: (n.t * BPM) / 60, d: (n.d * BPM) / 60, midi: n.midi })) }] }), `free-play-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.mid`);
    $('tles').onclick = makeLesson; $('tdel').onclick = () => { stopPlayback(); take = null; paintTake(); };
  };
  const makeLesson = () => {
    const beats = (x) => Math.round(((x * BPM) / 60) * 4) / 4; const split = S.fpSplit === 'off' ? 0 : +S.fpSplit;
    const l = blankLesson(); l.title = 'Free play ' + new Date().toLocaleString(); l.bpm = BPM; l.creator = 'Me'; l.source = 'Played in Pianista free play';
    for (const tr of l.tracks) tr.notes = take.filter((n) => (tr.hand === 'L') === (n.midi < split)).map((n) => ({ t: beats(n.t), d: Math.max(0.25, beats(n.d)), midi: n.midi }));
    const f = finalizeLesson({ ...l, id: `my-${Date.now().toString(36)}`, addedAt: new Date().toISOString() }); store.saveSheet(f); location.hash = `#/edit/${f.id}`;
  };
  function stopPlayback() { playTimers.forEach(clearTimeout); playTimers = []; playing = false; for (const m of [...holds.keys()]) noteOff(m, 'play'); const b = $('tplay'); if (b) b.textContent = '▶ Play back'; }
  function playBack() {
    playing = true; $('tplay').textContent = '■ Stop';
    for (const n of take) { playTimers.push(setTimeout(() => noteOn(n.midi, 0.8, 'play'), n.t * 1000), setTimeout(() => noteOff(n.midi, 'play'), (n.t + n.d) * 1000)); }
    playTimers.push(setTimeout(stopPlayback, (Math.max(...take.map((n) => n.t + n.d)) + 0.3) * 1000));
  }
  $('recb').onclick = $('rec').onclick = () => (rec ? recStop() : recStart());

  // ---- one note path for every input ----
  let lastIn = ''; const holds = new Map(); // midi -> {release} (sound)
  const grade = (v) => (v > 0.75 ? 'perfect' : v > 0.45 ? 'good' : 'bad');
  function noteOn(m, vel = 0.8, src = 'key') {
    if (!stage.x.has(m)) { // outside the chosen keyboard size: grow to the smallest size that holds it (so MIDI notes are never invisible)
      const fit = Object.entries(KEYBOARD_SIZES).filter(([, [a, b]]) => m >= a && m <= b).sort((x, y) => x[0] - y[0])[0]; if (!fit || +fit[0] <= +S.fpSize) return;
      S.fpSize = +fit[0]; $('fpSize').value = fit[0]; store.setSetting('fpSize', S.fpSize); setSize();
    }
    if (src === 'key' || src === 'touch') lastIn = `${NAMES[m % 12]}${Math.floor(m / 12) - 1} · vel ${Math.round(vel * 127)}`;
    if (src !== 'mic' || S.fpMicSound) { holds.get(m)?.release(); holds.set(m, synth.hold(m, vel)); }
    const hand = stage.handOf(m), col = stage.color(hand, m);
    stage.liveOn(m, hand); stage.press(m, hand); stage.burst(m, col, grade(vel)); if (S.labels !== 'off') stage.pop(stage.label(m), m, col);
    if (rec && src !== 'play') { rec.t0 ??= performance.now(); rec.open.set(m, performance.now()); }
  }
  function noteOff(m, src = 'key') {
    holds.get(m)?.release(); holds.delete(m); stage.liveOff(m);
    if (rec && src !== 'play' && rec.open.has(m)) { const st = rec.open.get(m); rec.open.delete(m); rec.notes.push({ t: st, d: performance.now() - st, midi: m }); }
  }
  stage.onPress = (m) => noteOn(m, 0.8, 'touch'); stage.onRelease = (m) => noteOff(m, 'touch');
  const kdown = (m, vel = 0.8) => { stage.held.set(m, (stage.held.get(m) || 0) + 1); noteOn(m, vel); };
  const kup = (m) => { const n = (stage.held.get(m) || 1) - 1; if (n <= 0) stage.held.delete(m); else stage.held.set(m, n); noteOff(m); };
  const mid = Math.round(((stage.lo + stage.hi) / 2 - 12) / 12) * 12;
  const unKeys = bindKeyboardPanel(view.querySelector('.kbpanel'), { onDown: kdown, onUp: kup }, { base: Math.max(36, Math.min(60, mid)), pedal: true });
  const unMidi = bindMidi({ onDown: kdown, onUp: kup }, (names) => { const el = view.querySelector('.kb-midi'); if (el) el.textContent = names === null ? 'MIDI keyboards: not supported in this browser (use Chrome/Edge)' : names.length ? 'MIDI: ' + names.join(', ') : 'MIDI: no keyboard found - plug one in'; });
  const kbhint = document.createElement('small'); kbhint.className = 'muted'; kbhint.textContent = 'Space = sustain pedal'; view.querySelector('.kbpanel').append(kbhint);

  // ---- sustain pedal (on-screen: hold) ----
  for (const id of ['pedal', 'pedb']) {
    const b = $(id); b.style.touchAction = 'none';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } sustain.set(true, 'touch'); });
    const up = () => sustain.set(false, 'touch'); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  }
  const susSel = $('susMode'); susSel.value = sustain.mode;
  susSel.onchange = () => { store.setSetting('sustainMode', susSel.value); sustain.setMode(susSel.value); document.querySelectorAll('.kb-sus').forEach((s) => { s.value = susSel.value; }); };
  const unSus = sustain.subscribe((on) => { susSel.value = sustain.mode; $('pedal').classList.toggle('on', on); $('pedb').classList.toggle('primary', on); });

  // ---- microphone ----
  const refreshDevices = async () => { const devs = await Mic.devices(); $('dev').innerHTML = '<option value="">Default</option>' + devs.map((d) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Microphone')}</option>`).join(''); };
  refreshDevices(); navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
  mic.onNote = (m) => noteOn(m, 0.8, 'mic'); mic.onOff = (m) => noteOff(m, 'mic');
  mic.onLevel = (v) => { $('lvl').style.width = Math.min(100, v * 600) + '%'; };
  const startMic = async () => { try { await mic.start($('dev').value || undefined); mic.setRange(stage.lo, stage.hi); $('mic').textContent = 'Disable microphone'; $('micmsg').textContent = 'Listening… play your piano.'; refreshDevices(); } catch (e) { $('micmsg').textContent = 'Mic error: ' + e.message; } };
  $('mic').onclick = () => { if (mic.running) { mic.stop(); $('mic').textContent = 'Enable microphone'; $('micmsg').textContent = 'Mic off.'; } else startMic(); };
  $('dev').onchange = () => { if (mic.running) startMic(); };

  // ---- panel / fullscreen / loop ----
  const setPanel = (hidden) => { pl.classList.toggle('nopanel', hidden); store.setSetting('panelHidden', hidden); setTimeout(() => stage.resize(), 50); };
  if (S.panelHidden) pl.classList.add('nopanel');
  $('tp').onclick = () => setPanel(!pl.classList.contains('nopanel'));
  const isFull = () => !!document.fullscreenElement || pl.classList.contains('pseudo');
  $('fs').onclick = async () => {
    if (isFull()) { if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); pl.classList.remove('pseudo'); }
    else { try { await pl.requestFullscreen({ navigationUI: 'hide' }); } catch { pl.classList.add('pseudo'); } setPanel(true); }
    setTimeout(() => stage.resize(), 100);
  };
  const onFs = () => { if (!document.fullscreenElement) pl.classList.remove('pseudo'); setTimeout(() => stage.resize(), 100); };
  document.addEventListener('fullscreenchange', onFs);

  const onVol = (e) => { S.volume = e.detail; }; addEventListener('pianista:volume', onVol); // MIDI volume knob
  const unMap = midimap.register({ record: () => $('recb').click(), stop: () => (rec ? recStop() : stopPlayback()), playpause: () => $('tplay')?.click(), playback: () => $('tplay')?.click(), fxNext: () => cycleSelect($('hitFx')), bgNext: () => cycleSelect($('bgStyle')), sizeNext: () => cycleSelect($('fpSize')), micToggle: () => $('mic').click() });
  let last = performance.now(), raf;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; stage.draw(dt);
    $('hl').textContent = lastIn ? `Played ${lastIn}` : 'Free play'; $('hr').textContent = rec ? `● REC ${rec.t0 ? ((performance.now() - rec.t0) / 1000).toFixed(1) + ' s' : 'waiting for a note'}` : '';
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  bindSoundPicker(view.querySelector('.soundpick'));
  window.__pianista = { stage, mic, synth, noteOn, noteOff }; // debugging / tests

  return () => { unMap(); removeEventListener('pianista:volume', onVol); cancelAnimationFrame(raf); mic.stop(); stopPlayback(); recStop(); holds.forEach((h) => h.release()); unKeys(); unMidi(); unSus(); sustain.reset(); document.removeEventListener('fullscreenchange', onFs); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
}
