import { API_BASE, SITE } from './config.js';
import { store } from './ui/store.js';
import { renderLibrary } from './ui/library.js';
import { renderPlayer } from './ui/playerView.js';
import { renderHelp } from './ui/help.js';
import { initAccount, syncNow } from './ui/account.js';
import { renderEditor } from './ui/editor.js';
import { renderCompose } from './ui/compose.js';
import { renderGame } from './ui/game.js';

const root = document.documentElement;
const view = document.getElementById('view');

// theme
const prefs = store.get().prefs;
root.dataset.theme = prefs.mode; root.dataset.accent = prefs.accent;
const modeEl = document.getElementById('mode'); modeEl.value = prefs.mode;
modeEl.onchange = () => { root.dataset.theme = modeEl.value; store.setPref('mode', modeEl.value); };
// accent: colored circles instead of a text dropdown
const accEl = document.getElementById('accent');
const ACCENTS = { cyan: '#22d3ee', violet: '#a78bfa', emerald: '#34d399', amber: '#fbbf24', rose: '#fb7185', blue: '#60a5fa' };
accEl.innerHTML = Object.entries(ACCENTS).map(([k, c]) => `<button class="sw" role="radio" data-accent="${k}" title="${k[0].toUpperCase() + k.slice(1)}" aria-label="${k}" style="--c:${c}"></button>`).join('');
const paintAccent = () => accEl.querySelectorAll('.sw').forEach((b) => { const on = b.dataset.accent === root.dataset.accent; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
accEl.onclick = (e) => { const b = e.target.closest('.sw'); if (!b) return; root.dataset.accent = b.dataset.accent; store.setPref('accent', b.dataset.accent); paintAccent(); };
paintAccent();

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
  else if (r === 'game') cleanup = arg ? await renderPlayer(view, decodeURIComponent(arg), { game: true }) : await renderGame(view);
  else if (r === 'compose') cleanup = await renderCompose(view, decodeURIComponent(arg || ''));
  else if (r === 'help') renderHelp(view);
  else await renderLibrary(view);
}
addEventListener('hashchange', route);
route();
export { API_BASE };
