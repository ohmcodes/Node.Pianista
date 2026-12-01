import { API_BASE, SITE } from './config.js';
import { store } from './ui/store.js';
import { renderLibrary } from './ui/library.js';
import { renderPlayer } from './ui/playerView.js';
import { renderHelp } from './ui/help.js';
import { initAccount, syncNow } from './ui/account.js';
import { renderEditor } from './ui/editor.js';
import { renderCompose } from './ui/compose.js';

const root = document.documentElement;
const view = document.getElementById('view');

// theme
const prefs = store.get().prefs;
root.dataset.theme = prefs.mode; root.dataset.accent = prefs.accent;
for (const id of ['mode', 'accent']) {
  const el = document.getElementById(id); el.value = prefs[id];
  el.onchange = () => { root.dataset[id === 'mode' ? 'theme' : 'accent'] = el.value; store.setPref(id, el.value); };
}

// footer
document.getElementById('footer').innerHTML =
  `<div>${Object.entries(SITE.donate).map(([k, u]) => `<a href="${u}" target="_blank" rel="noopener">♥ ${k}</a>`).join('')}</div>` +
  `<div style="margin-top:8px">© ${new Date().getFullYear()} ${SITE.name} · <a href="${SITE.github}" target="_blank" rel="noopener">Source on GitHub</a> · MIT License</div>`;

initAccount(document.getElementById('acct'));
syncNow();
let cleanup = null;
async function route() {
  cleanup?.(); cleanup = null;
  const [, r, arg] = location.hash.split('/');
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === (r || '')));
  if (r === 'play') cleanup = await renderPlayer(view, decodeURIComponent(arg || ''));
  else if (r === 'edit') cleanup = await renderEditor(view, decodeURIComponent(arg || ''));
  else if (r === 'compose') cleanup = await renderCompose(view, decodeURIComponent(arg || ''));
  else if (r === 'help') renderHelp(view);
  else await renderLibrary(view);
}
addEventListener('hashchange', route);
route();
export { API_BASE };
