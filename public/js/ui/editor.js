import { Roll } from '../editor/roll.js';
import { printHtml } from '../editor/engrave.js';
import { blankLesson, finalizeLesson, validateLesson, GENRES, LEVELS, SHARE_LICENSES } from '../shared/lesson.js';
import { playLesson } from '../audio/synth.js';
import { synth } from '../audio/shared.js';
import { soundPickerHtml, bindSoundPicker } from './soundPicker.js';
import { store } from './store.js';
import { api, auth } from '../api.js';
import { allItems, loadSheet, esc } from './library.js';

const SIGS = { '4/4': [4, 4], '3/4': [3, 4], '2/4': [2, 4], '6/8': [6, 8] };

export async function renderEditor(view, id) {
  let lesson = blankLesson();
  if (id) {
    const meta = (await allItems()).find((s) => s.id === id);
    if (meta) {
      lesson = structuredClone(await loadSheet(meta));
      if (!meta.local) { // editing someone else's sheet = fork it
        lesson.id = ''; lesson.title += ' (my version)'; lesson.source = `Arranged from "${meta.title}" (${meta.license})`; lesson.creator = '';
      }
    }
  }
  lesson.timeSig ||= [4, 4];
  if (!lesson.creator) lesson.creator = auth.user?.name || '';
  const sigKey = Object.keys(SIGS).find((k) => SIGS[k][0] === lesson.timeSig[0] && SIGS[k][1] === lesson.timeSig[1]) || '4/4';
  const opt = (arr, cur) => arr.map((v) => `<option ${v === cur ? 'selected' : ''}>${v}</option>`).join('');

  view.innerHTML = `
  <div class="ed-top">
    <div class="ed-meta">
      <input id="title" placeholder="Title" value="${esc(lesson.title)}" style="min-width:200px">
      <input id="composer" placeholder="Composer / original artist" value="${esc(lesson.composer)}">
      <select id="genre">${opt(GENRES, lesson.genre)}</select><select id="level">${opt(LEVELS, lesson.level)}</select>
      <label class="inl">BPM <input id="bpm" type="number" min="30" max="240" value="${lesson.bpm}" style="width:70px"></label>
      <select id="sig">${opt(Object.keys(SIGS), sigKey)}</select>
    </div>
    <div class="row">
      <button id="play" class="primary">▶ Play</button><button id="save">Save</button><button id="practice">Practice ▸</button>
      <button id="print">Print / PDF</button><button id="export">Export JSON</button><button id="import">Import JSON</button><a class="chip" href="#/import" style="align-self:center">More imports (MIDI, MusicXML, audio)</a><button id="publish">Share to community</button>
    </div>
  </div>
  <div class="ed-tools row">
    <label class="inl">Draw with <select id="hand"><option value="R">Right hand (blue)</option><option value="L">Left hand (orange)</option></select></label>
    <label class="inl">Snap <select id="snap"><option value="1">1 beat</option><option value="0.5">1/2</option><option value="0.25" selected>1/4</option><option value="0.125">1/8</option></select></label>
    <label class="inl">Zoom <input id="zoom" type="range" min="24" max="160" value="64"></label>
    <label class="inl"><input id="letters" type="checkbox" checked> Letters</label>
    <label class="inl">Lyric <input id="lyric" maxlength="24" placeholder="select a note" style="width:130px" disabled></label>
    ${soundPickerHtml()}<button id="clear">Clear all</button><button id="del">Delete sheet</button>
    <small class="muted" id="count"></small>
  </div>
  <div id="roll" class="rollwrap"></div>
  <p class="muted" style="font-size:13px">Click empty grid to add a note · drag to move · drag the right edge to resize · right-click or Delete to remove. Notes in the <b>blue</b> track are the right-hand (voice/melody), <b>orange</b> the left-hand (chords/bass).</p>
  <div class="panel" id="sharebox" style="display:none;margin-top:10px">
    <b>Share to community</b>
    <label>License <select id="lic">${opt(SHARE_LICENSES, SHARE_LICENSES.includes(lesson.license) ? lesson.license : 'CC0')}</select></label>
    <label style="justify-content:flex-start;gap:8px"><input id="rights" type="checkbox"> I made this or have the right to share it (no copyrighted songs without permission)</label>
    <div class="row"><button id="doshare" class="primary">Publish</button><button id="cancelshare">Cancel</button></div><small id="sharemsg" class="muted"></small>
  </div>`;
  const $ = (q) => view.querySelector('#' + q);
  const msg = (t) => { $('count').textContent = t; };
  bindSoundPicker(view.querySelector('.soundpick'));

  const roll = new Roll($('roll'), lesson, {
    onChange: () => { count(); },
    onSelect: (n) => { const l = $('lyric'); l.disabled = !n; l.value = n?.lyric || ''; },
    onAudition: (m) => synth.noteOn(m, 0.8, 0.5),
  });
  const count = () => { const n = lesson.tracks.reduce((a, t) => a + t.notes.length, 0); msg(`${n} notes`); };
  count();

  const read = () => {
    lesson.title = $('title').value.trim(); lesson.composer = $('composer').value.trim();
    lesson.genre = $('genre').value; lesson.level = $('level').value; lesson.bpm = +$('bpm').value || 100; lesson.timeSig = SIGS[$('sig').value];
    return finalizeLesson(lesson);
  };
  ['title', 'composer', 'genre', 'level', 'bpm', 'sig'].forEach((k) => { $(k).onchange = () => { read(); roll.draw(); }; });
  $('hand').onchange = () => { roll.opts.hand = $('hand').value; };
  $('snap').onchange = () => { roll.opts.snap = +$('snap').value; roll.draw(); };
  $('zoom').oninput = () => { roll.opts.ppb = +$('zoom').value; roll.resize(); };
  $('letters').onchange = () => { roll.opts.letters = $('letters').checked; roll.draw(); };
  $('lyric').oninput = () => { if (roll.sel) { roll.sel.lyric = $('lyric').value || undefined; roll.draw(); } };

  // preview playback with moving playhead
  let player = null, raf = 0;
  const stop = () => { player?.stop(); player = null; cancelAnimationFrame(raf); roll.playhead = null; roll.draw(); $('play').textContent = '▶ Play'; };
  $('play').onclick = () => {
    if (player) return stop();
    const l = read(); if (!l.noteCount) return msg('Add some notes first');
    player = playLesson(synth, l, 0); $('play').textContent = '■ Stop';
    const tick = () => {
      if (!player) return; const b = player.beat(); roll.playhead = b;
      const x = b * roll.opts.ppb; if (x > roll.scroll.scrollLeft + roll.scroll.clientWidth - 40) roll.scroll.scrollLeft = x - 80;
      roll.draw(); if (b > l.duration + 1) return stop(); raf = requestAnimationFrame(tick);
    };
    tick();
  };

  const save = () => {
    const l = read(); const err = validateLesson(l); if (err) { msg(err); return null; }
    if (!l.id) { l.id = `my-${Date.now().toString(36)}`; lesson.id = l.id; }
    l.addedAt = l.addedAt || new Date().toISOString(); l.creator ||= 'Me';
    store.saveSheet(l); msg(`Saved on this device (${l.noteCount} notes)`); return l;
  };
  $('save').onclick = save;
  $('practice').onclick = () => { const l = save(); if (l) { stop(); location.hash = `#/play/${encodeURIComponent(l.id)}`; } };
  $('clear').onclick = () => { if (confirm('Remove all notes?')) { lesson.tracks.forEach((t) => (t.notes = [])); roll.select(null); roll.draw(); count(); } };
  $('del').onclick = () => { if (lesson.id && confirm('Delete this sheet from this device?')) { store.deleteSheet(lesson.id); location.hash = '#/'; } };

  $('export').onclick = () => {
    const l = read(); const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(l, null, 1)], { type: 'application/json' }));
    a.download = `${(l.title || 'sheet').replace(/[^\w-]+/g, '_')}.pianista.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  $('import').onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      try {
        const j = JSON.parse(await inp.files[0].text()); const err = validateLesson(j); if (err) return msg('Import failed: ' + err);
        j.id = ''; renderEditorWith(j);
      } catch { msg('Import failed: not a Pianista JSON file'); }
    };
    inp.click();
  };
  const renderEditorWith = (j) => { const nid = `my-${Date.now().toString(36)}`; store.saveSheet({ ...j, id: nid }); location.hash = `#/edit/${nid}`; };

  // print / save as PDF (browser dialog)
  $('print').onclick = () => {
    const l = read(); if (!l.noteCount) return msg('Add some notes first');
    let area = document.getElementById('printArea');
    if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.append(area); }
    area.innerHTML = printHtml(l, { letters: $('letters').checked }); print();
  };

  // share
  $('publish').onclick = () => { if (!auth.user) return msg('Sign in (top right) to share with the community'); $('sharebox').style.display = 'flex'; };
  $('cancelshare').onclick = () => { $('sharebox').style.display = 'none'; };
  $('doshare').onclick = async () => {
    if (!$('rights').checked) return ($('sharemsg').textContent = 'Please confirm you have the right to share this.');
    lesson.license = $('lic').value; const l = read(); const err = validateLesson(l, { share: true });
    if (err) return ($('sharemsg').textContent = err);
    try {
      const r = await api('/community/sheets', { method: 'POST', body: { lesson: { ...l, communityId: lesson.communityId } } });
      lesson.communityId = r.id; save(); $('sharemsg').textContent = 'Published! It will show in the library for everyone.';
    } catch (e) { $('sharemsg').textContent = e.message; }
  };

  return () => { stop(); roll.destroy(); };
}
