import { Roll } from '../editor/roll.js';
import { playLesson, INSTRUMENTS } from '../audio/synth.js';
import { synth } from '../audio/shared.js';
import { soundPickerHtml, bindSoundPicker } from './soundPicker.js';
import { renderProject, captureProject, encodeMp3, encodeWav, encodeMidi, download } from '../audio/export.js';
import { Recorder } from '../audio/recorder.js';
import { midimap, cycleSelect, setRange01 } from '../audio/midimap.js';
import { finalizeLesson, blankLesson } from '../shared/lesson.js';
import { store } from './store.js';
import { RANGES } from '../editor/roll.js';
import { bindKeyboardPanel, bindMidi, keyboardPanelHtml, toast } from '../audio/pckeys.js';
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
      <label class="inl" title="Vertical zoom: taller or shorter keys and rows (also Alt + mouse wheel)">V-Zoom <input id="vzoom" type="range" min="40" max="400" value="100"></label>
      <label class="inl" title="Real piano: play near the microphone. Keyboard: use your PC keys or a MIDI keyboard.">Record with <select id="src"><option value="mic">Real piano (microphone)</option><option value="keys" selected>Keyboard (PC keys or MIDI)</option></select></label>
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
  $('vzoom').oninput = () => { roll.setVZ(+$('vzoom').value / 100); store.setSetting('rollVZ', roll.vz); };
  roll.cb.onVZoom = (v) => { const z = view.querySelector('#vzoom'); if (z) z.value = Math.round(v * 100); };
  { const vz = +store.get().settings.rollVZ; if (vz) { roll.vz = Math.min(4, Math.max(0.4, vz)); $('vzoom').value = Math.round(roll.vz * 100); roll.resize(); } }
  $('open').onchange = () => { if ($('open').value) location.hash = `#/compose/${$('open').value}`; };
  // keep the roll's note counts fresh
  const refresh = setInterval(() => { $('tracks').querySelectorAll('.trk small').forEach((el, i) => { el.textContent = `${p.tracks[i]?.notes.length ?? 0} notes`; }); }, 800);

  // playback
  let player = null, raf = 0;
  const stop = () => { player?.stop(); player = null; cancelAnimationFrame(raf); roll.playhead = null; roll.draw(); $('play').textContent = '▶ Play'; };
  const total = () => Math.max(0, ...p.tracks.flatMap((t) => t.notes.map((n) => n.t + n.d)));
  const startPlay = (from) => {
    if (!total()) return msg('Add or record some notes first');
    player?.stop(); cancelAnimationFrame(raf);
    const to = roll.end ?? Infinity; player = playLesson(synth, p, from, to); $('play').textContent = '■ Stop'; const end = total();
    const tick = () => { if (!player) return; const b = player.beat(); roll.playhead = b; const x = b * roll.opts.ppb; if (x > roll.scroll.scrollLeft + roll.scroll.clientWidth - 40) roll.scroll.scrollLeft = x - 80; roll.draw(); if (b >= to) return startPlay(from); if (b > end + 1) return stop(); raf = requestAnimationFrame(tick); };
    tick();
  };
  $('play').onclick = () => { if (player) return stop(); if (recorder.active) return; startPlay(roll.start || 0); };
  roll.cb.onSeek = (b) => { msg(''); if (player) startPlay(b); }; // scrubbing during playback jumps there
  roll.cb.onLoop = (a, b) => { msg(b != null ? `Loop: beats ${a.toFixed(2)} to ${b.toFixed(2)} — drag the blue / orange markers to adjust, click the ruler to clear` : ''); if (player) startPlay(a); }; // drag on the ruler = loop range

  // recording (shared Recorder): real piano via microphone, or PC keyboard / MIDI keyboard
  const recorder = new Recorder({
    synth, getBpm: () => p.bpm, getSnap: () => roll.opts.snap, getTrack: () => cur(),
    onFrame: (b, counting) => { roll.playhead = Math.max(0, b); msg(counting ? `Count-in… ${Math.ceil(-b)}` : `Recording… beat ${b.toFixed(1)}`); roll.draw(); },
    onChange: () => roll.resize(),
    onState: (on) => { $('rec').textContent = on ? '■ Stop recording' : '● Record'; $('rec').classList.toggle('primary', on); $('src').disabled = on; if (!on) { roll.playhead = null; roll.resize(); paintTracks(); msg('Recorded. Press Play to listen, or edit notes in the grid.'); } },
  });
  const stopRec = () => recorder.stop();
  $('rec').onclick = async () => {
    if (recorder.active) return stopRec(); if (player) stop();
    try { const sf = await import('../audio/sf.js'); await sf.ready(); toast('Recording with: ' + await sf.soundLabel()); await recorder.start($('src').value); } catch (e) { msg('Recording error: ' + e.message + ($('src').value === 'mic' ? ' (the mic needs https:// or localhost)' : '')); }
  };

  // PC keyboard + MIDI keyboard: always audition on the selected track's instrument; while recording they are captured
  const kHolds = new Map();
  const kDown = (m) => { roll.keyOn(m); kHolds.get(m)?.release(); kHolds.set(m, synth.hold(m, 0.85, cur().instrument)); recorder.mode === 'keys' && recorder.noteOn(m); };
  const kUp = (m) => { roll.keyOff(m); kHolds.get(m)?.release(); kHolds.delete(m); recorder.mode === 'keys' && recorder.noteOff(m); };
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

  const unMap = midimap.register({ record: () => $('rec').click(), playpause: () => $('play').click(), stop: () => (recorder.active ? stopRec() : stop()),
    trackPrev: () => stepTrack(-1), trackNext: () => stepTrack(1), loopA: () => roll.loopPoint('a'), loopB: () => roll.loopPoint('b'), loopClear: () => { roll.loopClear(); msg(''); }, zoom: (v) => setRange01($('zoom'), v), vzoom: (v) => setRange01($('vzoom'), v) });
  function stepTrack(d) { const i = Math.max(0, p.tracks.findIndex((t) => t.id === active)), n = p.tracks[(i + d + p.tracks.length) % p.tracks.length]; active = n.id; roll.opts.hand = active; paintTracks(); msg('Track: ' + n.name); }
  return () => { unMap(); stop(); stopRec(); clearInterval(refresh); roll.destroy(); unKeys(); unMidi(); kHolds.forEach((h) => h.release()); };
}
