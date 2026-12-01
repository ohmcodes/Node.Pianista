import { Roll } from '../editor/roll.js';
import { playLesson, INSTRUMENTS } from '../audio/synth.js';
import { synth } from '../audio/shared.js';
import { soundPickerHtml, bindSoundPicker } from './soundPicker.js';
import { renderProject, captureProject, encodeMp3, encodeWav, encodeMidi, download } from '../audio/export.js';
import { Mic } from '../mic/mic.js';
import { finalizeLesson, blankLesson } from '../shared/lesson.js';
import { store } from './store.js';
import { RANGES } from '../editor/roll.js';
import { bindKeyboardPanel, bindMidi, keyboardPanelHtml } from '../audio/pckeys.js';
import { esc } from './library.js';

const COLORS = ['#38bdf8', '#f59e0b', '#34d399', '#fb7185', '#a78bfa', '#fbbf24'];
let uid = 0;
const newTrack = (i, name) => ({ id: `t${Date.now().toString(36)}${uid++}`, name: name || `Track ${i + 1}`, instrument: i === 0 ? 'piano' : i === 1 ? 'bass' : 'strings', vol: 0.8, mute: false, solo: false, color: COLORS[i % COLORS.length], hand: i === 0 ? 'R' : 'L', notes: [] });
const newProject = () => ({ id: '', title: 'My composition', bpm: 100, timeSig: [4, 4], tracks: [newTrack(0, 'Melody'), newTrack(1, 'Bass')] });

export async function renderCompose(view, id) {
  const projects = store.get().projects || {};
  const p = id && projects[id] ? structuredClone(projects[id]) : newProject();
  let active = p.tracks[0].id;

  view.innerHTML = `
  <div class="ed-top">
    <div class="ed-meta"><input id="title" value="${esc(p.title)}" style="min-width:220px"><label class="inl">BPM <input id="bpm" type="number" min="30" max="240" value="${p.bpm}" style="width:70px"></label>
      <select id="open"><option value="">Open project…</option>${Object.values(projects).map((x) => `<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</select></div>
    <div class="row"><button id="play" class="primary">▶ Play</button><button id="rec">● Record</button><button id="save">Save</button>
      <button id="mp3">Export MP3</button><button id="wav">WAV</button><button id="mid">MIDI</button><button id="lesson">Make lesson</button></div>
  </div>
  <div class="comp">
    <div class="tracks panel" id="tracks"></div>
    <div style="min-width:0"><div class="ed-tools row"><label class="inl">Snap <select id="snap"><option value="1">1 beat</option><option value="0.5">1/2</option><option value="0.25" selected>1/4</option><option value="0.125">1/8</option></select></label>
      <label class="inl">Size <select id="rsize"><option value="0.6">60%</option><option value="0.65">65%</option><option value="0.75">75%</option><option value="0.8">80%</option><option value="1" selected>100%</option><option value="1.25">125%</option><option value="1.5">150%</option><option value="2">200%</option></select></label>
    <label class="inl">Keys <select id="rkeys"><option value="88">88 (A0–C8)</option><option value="61" selected>61 (C2–C7)</option><option value="49">49 (C2–C6)</option><option value="37">37 (C3–C6)</option></select></label>
    <button id="rpan" type="button" title="Hand tool: drag to pan (or hold Space, or middle mouse). Ctrl+wheel or pinch = zoom, Shift+wheel = sideways">✋ Pan</button><button id="rfit" type="button" title="Scroll to your notes">Fit</button>
      <label class="inl">Zoom <input id="zoom" type="range" min="24" max="160" value="56"></label>
      <label class="inl">Record from <select id="src"><option value="both">Mic + MIDI keyboard</option><option value="mic">Microphone</option><option value="midi">MIDI keyboard</option><option value="keys">PC keyboard</option></select></label>
      <small class="muted" id="msg"></small></div>
      ${soundPickerHtml()}
      ${keyboardPanelHtml()}
      <div id="roll" class="rollwrap"></div></div>
  </div>
  <p class="muted" style="font-size:13px">Keyboard layout and octave are in the Keys box below. Zoom: ctrl+wheel or pinch · pan: ✋ button, Space-drag or middle mouse. Click the grid to add notes to the <b>selected track</b>. <b>Record</b> counts in 4 beats, then captures what you play on the mic / MIDI keyboard into the selected track (quantized to the snap). <b>Make lesson</b> merges tracks into a right-hand / left-hand practice sheet you can edit, practice and share.</p>`;
  const $ = (q) => view.querySelector('#' + q);
  const msg = (t) => { $('msg').textContent = t; };
  bindSoundPicker(view.querySelector('.soundpick'));

  const roll = new Roll($('roll'), p, { onChange: () => {}, onSelect: () => {}, onAudition: (m) => synth.noteOn(m, 0.8, 0.5, 0, cur().instrument) });
  roll.opts.ppb = 56; roll.opts.hand = active; roll.resize();
  const cur = () => p.tracks.find((t) => t.id === active) || p.tracks[0];

  const paintTracks = () => {
    $('tracks').innerHTML = p.tracks.map((t) => `
      <div class="trk ${t.id === active ? 'on' : ''}" data-id="${t.id}" style="border-left:4px solid ${t.color}">
        <div class="row" style="flex-wrap:nowrap"><input class="tn" value="${esc(t.name)}" style="flex:1;min-width:0"><button class="m ${t.mute ? 'primary' : ''}" title="Mute">M</button><button class="s ${t.solo ? 'primary' : ''}" title="Solo">S</button><button class="x" title="Delete track">✕</button></div>
        <select class="ins">${Object.entries(INSTRUMENTS).map(([k, v]) => `<option value="${k}" ${k === t.instrument ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <label class="inl">Vol <input class="vol" type="range" min="0" max="1" step="0.05" value="${t.vol}"></label>
        <label class="inl">In lesson <select class="hd"><option value="R" ${t.hand === 'R' ? 'selected' : ''}>Right hand</option><option value="L" ${t.hand === 'L' ? 'selected' : ''}>Left hand</option><option value="-" ${t.hand === '-' ? 'selected' : ''}>Skip</option></select></label>
        <small class="muted">${t.notes.length} notes</small>
      </div>`).join('') + '<button id="add">+ Add track</button>';
    $('add').onclick = () => { if (p.tracks.length >= 8) return msg('Max 8 tracks'); const t = newTrack(p.tracks.length); p.tracks.push(t); active = t.id; roll.opts.hand = active; paintTracks(); roll.draw(); };
    $('tracks').querySelectorAll('.trk').forEach((el) => {
      const t = p.tracks.find((x) => x.id === el.dataset.id);
      el.onclick = (e) => { if (e.target.closest('input,select,button')) return; active = t.id; roll.opts.hand = active; paintTracks(); };
      el.querySelector('.tn').oninput = (e) => { t.name = e.target.value; };
      el.querySelector('.ins').onchange = (e) => { t.instrument = e.target.value; synth.noteOn(60, 0.8, 0.6, 0, t.instrument); };
      el.querySelector('.vol').oninput = (e) => { t.vol = +e.target.value; };
      el.querySelector('.hd').onchange = (e) => { t.hand = e.target.value; };
      el.querySelector('.m').onclick = () => { t.mute = !t.mute; paintTracks(); };
      el.querySelector('.s').onclick = () => { t.solo = !t.solo; paintTracks(); };
      el.querySelector('.x').onclick = () => { if (p.tracks.length < 2) return msg('Keep at least one track'); if (!confirm(`Delete "${t.name}"?`)) return; p.tracks = p.tracks.filter((x) => x !== t); if (active === t.id) { active = p.tracks[0].id; roll.opts.hand = active; } paintTracks(); roll.draw(); };
    });
  };
  paintTracks();

  $('title').onchange = () => { p.title = $('title').value.trim() || 'Untitled'; };
  $('bpm').onchange = () => { p.bpm = Math.min(240, Math.max(30, +$('bpm').value || 100)); };
  $('snap').onchange = () => { roll.opts.snap = +$('snap').value; roll.draw(); };

  // view: size / key count / pan / fit
  $('rsize').onchange = () => { roll.setScale(+$('rsize').value); store.setSetting('rollSize', $('rsize').value); };
  $('rkeys').onchange = () => { const [lo, hi] = RANGES[$('rkeys').value]; roll.setRange(lo, hi); roll.fitToNotes(); store.setSetting('rollKeys', $('rkeys').value); };
  $('rpan').onclick = () => { roll.opts.pan = !roll.opts.pan; $('rpan').classList.toggle('primary', roll.opts.pan); roll.cv.style.cursor = roll.opts.pan ? 'grab' : 'crosshair'; };
  $('rfit').onclick = () => roll.fitToNotes();
  { const sz = store.get().settings.rollSize, ky = store.get().settings.rollKeys; if (sz) { $('rsize').value = sz; roll.setScale(+sz); } if (ky && RANGES[ky]) { $('rkeys').value = ky; roll.setRange(...RANGES[ky]); roll.fitToNotes(); } }
  roll.cb.onZoom = (v) => { const z = view.querySelector('#zoom'); if (z) z.value = Math.round(v); };

  $('zoom').oninput = () => { roll.opts.ppb = +$('zoom').value; roll.resize(); };
  $('open').onchange = () => { if ($('open').value) location.hash = `#/compose/${$('open').value}`; };
  // keep the roll's note counts fresh
  const refresh = setInterval(() => { $('tracks').querySelectorAll('.trk small').forEach((el, i) => { el.textContent = `${p.tracks[i]?.notes.length ?? 0} notes`; }); }, 800);

  // playback
  let player = null, raf = 0;
  const stop = () => { player?.stop(); player = null; cancelAnimationFrame(raf); roll.playhead = null; roll.draw(); $('play').textContent = '▶ Play'; };
  const total = () => Math.max(0, ...p.tracks.flatMap((t) => t.notes.map((n) => n.t + n.d)));
  $('play').onclick = () => {
    if (player) return stop(); if (rec) return;
    if (!total()) return msg('Add or record some notes first');
    player = playLesson(synth, p, 0); $('play').textContent = '■ Stop'; const end = total();
    const tick = () => { if (!player) return; const b = player.beat(); roll.playhead = b; const x = b * roll.opts.ppb; if (x > roll.scroll.scrollLeft + roll.scroll.clientWidth - 40) roll.scroll.scrollLeft = x - 80; roll.draw(); if (b > end + 1) return stop(); raf = requestAnimationFrame(tick); };
    tick();
  };

  // recording: mic + Web MIDI -> quantized notes in the active track
  let rec = null; let mic = null; let midiAccess = null;
  const stopRec = () => {
    if (!rec) return; const { open, track } = rec; const now = (performance.now() - rec.t0) / 60000 * p.bpm;
    for (const [m, s] of open) pushNote(track, m, s, now);
    cancelAnimationFrame(rec.raf); mic?.stop(); mic = null;
    if (midiAccess) midiAccess.inputs.forEach((i) => { i.onmidimessage = null; });
    rec = null; $('rec').textContent = '● Record'; $('rec').classList.remove('primary'); roll.resize(); paintTracks(); msg('Recorded. Press Play to listen, or edit notes in the grid.');
  };
  const q = (b) => Math.round(b / roll.opts.snap) * roll.opts.snap;
  const pushNote = (track, m, start, end) => { const t = Math.max(0, q(start)); track.notes.push({ t, d: Math.max(roll.opts.snap, q(end) - t || roll.opts.snap), midi: m }); };
  $('rec').onclick = async () => {
    if (rec) return stopRec(); if (player) stop();
    const src = $('src').value; const track = cur(); const open = new Map();
    const beatNow = () => (performance.now() - rec.t0) / 60000 * p.bpm;
    const on = (m) => { if (!rec || rec.counting || open.has(m)) return; open.set(m, beatNow()); synth.noteOn(m, 0.7, 0.4, 0, track.instrument); };
    const off = (m) => { if (!rec || !open.has(m)) return; pushNote(track, m, open.get(m), beatNow()); open.delete(m); roll.resize(); };
    try {
      if (src !== 'midi' && src !== 'keys') { mic = new Mic(); mic.sens = 0.6; mic.setRange(36, 96); mic.onNote = on; mic.onOff = off; await mic.start(); }
      rec = { open, track, counting: true, t0: performance.now() + (60000 / p.bpm) * 4, raf: 0, on, off, keys: src !== 'mic' }; // PC keyboard + MIDI keyboard feed the same capture
    } catch (e) { rec = null; mic?.stop(); mic = null; return msg('Recording error: ' + e.message); }
    // 4-beat count-in with clicks, then capture
    const beatMs = 60000 / p.bpm; rec.t0 = performance.now() + beatMs * 4;
    $('rec').textContent = '■ Stop recording'; $('rec').classList.add('primary');
    for (let i = 0; i < 4; i++) setTimeout(() => synth.noteOn(i === 0 ? 84 : 79, 0.6, 0.05, 0, 'pluck'), i * beatMs);
    const loop = () => { if (!rec) return; const b = beatNow(); rec.counting = b < 0; roll.playhead = Math.max(0, b); msg(b < 0 ? `Count-in… ${Math.ceil(-b)}` : `Recording… beat ${b.toFixed(1)}`); roll.draw(); rec.raf = requestAnimationFrame(loop); };
    loop();
  };

  // PC keyboard + MIDI keyboard: always audition on the selected track's instrument; while recording they are captured
  const kHolds = new Map();
  const kDown = (m) => { roll.keyOn(m); kHolds.get(m)?.release(); kHolds.set(m, synth.hold(m, 0.85, cur().instrument)); if (rec?.keys) rec.on(m); };
  const kUp = (m) => { roll.keyOff(m); kHolds.get(m)?.release(); kHolds.delete(m); if (rec?.keys) rec.off(m); };
  const unKeys = bindKeyboardPanel(view.querySelector('.kbpanel'), { onDown: kDown, onUp: kUp });
  const unMidi = bindMidi({ onDown: kDown, onUp: kUp }, (names) => { view.querySelector('.kb-midi').textContent = names === null ? 'MIDI: not supported in this browser' : names.length ? 'MIDI: ' + names.join(', ') : ''; });

  // save / export
  const save = () => { if (!p.id) p.id = `proj-${Date.now().toString(36)}`; p.title = $('title').value.trim() || 'Untitled'; store.saveProject(structuredClone(p)); msg('Project saved on this device'); };
  $('save').onclick = save;
  const exporter = (label, fn) => async () => {
    if (!total()) return msg('Nothing to export yet'); msg(`${label}: rendering…`);
    try { const buf = synth.engine ? await captureProject(p, synth, (s) => msg(`${label}: recording in real time… ${s}s left`)) : await renderProject(p); const base = (p.title || 'composition').replace(/[^\w-]+/g, '_'); await fn(buf, base); msg(`${label} exported`); } catch (e) { msg(`${label} failed: ${e.message}`); }
  };
  $('mp3').onclick = exporter('MP3', async (buf, base) => download(await encodeMp3(buf), `${base}.mp3`));
  $('wav').onclick = exporter('WAV', async (buf, base) => download(encodeWav(buf), `${base}.wav`));
  $('mid').onclick = () => { if (!total()) return msg('Nothing to export yet'); download(encodeMidi(p), `${(p.title || 'composition').replace(/[^\w-]+/g, '_')}.mid`); };

  $('lesson').onclick = () => {
    const l = blankLesson(); l.title = p.title; l.bpm = p.bpm; l.timeSig = p.timeSig; l.creator = 'Me'; l.source = 'Composed in Pianista';
    for (const tr of l.tracks) {
      const seen = new Set();
      tr.notes = p.tracks.filter((t) => t.hand === tr.hand).flatMap((t) => t.notes).filter((n) => { const k = `${n.t}|${n.midi}`; if (seen.has(k)) return false; seen.add(k); return true; }).map((n) => ({ ...n }));
    }
    if (!l.tracks.some((t) => t.notes.length)) return msg('No notes in tracks marked Right/Left hand');
    const f = finalizeLesson({ ...l, id: `my-${Date.now().toString(36)}`, addedAt: new Date().toISOString() });
    store.saveSheet(f); location.hash = `#/edit/${f.id}`;
  };

  return () => { stop(); stopRec(); clearInterval(refresh); roll.destroy(); unKeys(); unMidi(); kHolds.forEach((h) => h.release()); };
}
