import { manifest, setSound, currentSound, userBanks, saveUserBank, deleteUserBank } from '../audio/sf.js';
import { esc } from './library.js';
import { api } from '../api.js';
import { store as store0 } from './store.js';
import { synth } from '../audio/shared.js';

/** HTML for the sound selector (place anywhere), then call bindSoundPicker(root). */
export const soundPickerHtml = () => `<div class="soundpick"><label>Sound <select class="sf-select"><option value="builtin">Built-in piano</option></select></label>
  <div class="row"><button class="sf-add" type="button">Add .sf2</button><button class="sf-more" type="button" hidden>Get more sounds</button><button class="sf-del" type="button" hidden>Remove</button><small class="muted sf-msg"></small></div>
  <div class="sf-store" hidden></div>
  <small class="muted sf-info"></small>
  <label title="Tremolo: the volume pulses like an electric piano. 0 = off.">Tremolo <input class="tr-depth" type="range" min="0" max="100" step="1"></label>
  <label title="How fast the tremolo pulses">Tremolo speed <input class="tr-rate" type="range" min="10" max="120" step="1"></label></div>`;

export async function bindSoundPicker(root) {
  const dep = root.querySelector('.tr-depth'), rate = root.querySelector('.tr-rate'); // tremolo (depth %, speed in tenths of Hz)
  const cfg = () => store0.get().settings; dep.value = Math.round((cfg().tremoloDepth || 0) * 100); rate.value = Math.round((cfg().tremoloRate || 5.5) * 10);
  const setTrem = () => { const d = dep.value / 100, r = rate.value / 10; synth.setTremolo(d, r); store0.setSetting('tremoloDepth', d); store0.setSetting('tremoloRate', r); };
  dep.oninput = rate.oninput = setTrem;
  const sel = root.querySelector('.sf-select'), msg = root.querySelector('.sf-msg'), info = root.querySelector('.sf-info'), del = root.querySelector('.sf-del');
  let banks = []; let mine = [];
  const fill = async (keep) => {
    banks = await manifest(); mine = await userBanks();
    sel.innerHTML = '<option value="builtin">Built-in piano</option>' +
      banks.map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('') + mine.map((n) => `<option value="user:${esc(n)}">★ ${esc(n)}</option>`).join('');
    if (keep && [...sel.options].some((o) => o.value === keep)) sel.value = keep;
  };
  await fill();
  const show = () => {
    const b = banks.find((x) => x.id === sel.value); del.hidden = !sel.value.startsWith('user:');
    info.innerHTML = b ? `${esc(b.license)} · ${esc(b.attribution)} · <a href="${esc(b.source)}" target="_blank" rel="noopener">source</a>` : sel.value.startsWith('user:') ? 'Your own SoundFont (stays on this device).' : banks.length ? '' : 'No SoundFonts installed: run <code>npm run soundfonts</code> on the server, or add your own .sf2.';
  };
  const choose = async (id) => {
    sel.disabled = true; try { await setSound(id, (t) => { msg.textContent = t; }); } catch (e) { msg.textContent = /got 'vers'/.test(e.message) ? 'SoundFont error: the server has Git LFS stub files instead of the real banks (run "git lfs pull" on the server and reseed the soundfonts volume).' : 'SoundFont error: ' + e.message; sel.value = 'builtin'; await setSound('builtin'); } finally { sel.disabled = false; show(); }
  };
  sel.value = [...sel.options].some((o) => o.value === currentSound()) ? currentSound() : 'builtin';
  sel.onchange = () => choose(sel.value); show();
  if (sel.value !== 'builtin') choose(sel.value); // restore last choice
  // "Get more sounds": banks the server offers but has not installed yet. Only the admin can make the server download one.
  const more = root.querySelector('.sf-more'), store = root.querySelector('.sf-store');
  const mb = (b) => (b.bytes ? ` (${Math.round(b.bytes / 1e6)} MB)` : b.big ? ' (large)' : '');
  const paint = (c) => {
    const todo = c.banks.filter((b) => !b.installed);
    store.innerHTML = todo.length ? todo.map((b) => `<div class="row"><span>${esc(b.name)}${mb(b)} <small class="muted">${esc(b.license)}</small></span>${b.canInstall ? `<button type="button" data-id="${esc(b.id)}">Install on server</button>` : `<small class="muted">${c.signedIn ? (c.mode === 'off' ? 'installing is turned off' : 'admin only') : 'sign in to install'}</small>`}</div>`).join('') + (c.signedIn ? '' : '<small class="muted">Sign in to install sounds on the server. You can always add your own .sf2.</small>') : '<small class="muted">Every available sound is installed.</small>';
    store.querySelectorAll('button[data-id]').forEach((btn) => { btn.onclick = () => install(btn.dataset.id); });
  };
  const poll = async (id) => {
    for (;;) {
      const c = await api('/soundfonts/catalog'); const j = c.job;
      if (!j || j.id !== id) return; msg.textContent = `${id}: ${j.state === 'error' ? 'failed - ' + j.error : j.text + (j.state === 'running' ? ' ' + Math.round((j.pct || 0) * 100) + '%' : '')}`;
      if (j.state !== 'running') { if (j.state === 'done') { await fill(sel.value); show(); } paint(c); return; }
      await new Promise((r) => setTimeout(r, 1500));
    }
  };
  const install = async (id) => { try { store.querySelectorAll('button').forEach((x) => (x.disabled = true)); await api(`/soundfonts/install/${encodeURIComponent(id)}`, { method: 'POST' }); await poll(id); } catch (e) { msg.textContent = 'Install failed: ' + e.message; store.querySelectorAll('button').forEach((x) => (x.disabled = false)); } };
  api('/soundfonts/catalog').then((c) => { if (c.banks.some((b) => !b.installed)) more.hidden = false; more.onclick = async () => { store.hidden = !store.hidden; if (!store.hidden) paint(await api('/soundfonts/catalog')); }; }).catch(() => {});
  root.querySelector('.sf-add').onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.sf2,.sf3';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return; msg.textContent = 'Saving…';
      try { await saveUserBank(f.name, await f.arrayBuffer()); const o = new Option(`★ ${f.name}`, `user:${f.name}`); sel.add(o); sel.value = o.value; await choose(o.value); } catch (e) { msg.textContent = 'Could not save: ' + e.message; }
    }; inp.click();
  };
  del.onclick = async () => { const id = sel.value; if (!id.startsWith('user:') || !confirm('Remove this SoundFont from this device?')) return; await deleteUserBank(id.slice(5)); sel.querySelector(`option[value="${CSS.escape(id)}"]`)?.remove(); sel.value = 'builtin'; await choose('builtin'); };
}
