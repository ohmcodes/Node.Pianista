import { Router } from 'express';
import { userFromToken } from '../functions/auth.js';
import { isAdmin } from '../functions/moderation.js';
import { catalog, isInstalled, jobStatus, startInstall } from '../functions/soundfonts.js';
import { rateLimit } from '../libs/rateLimit.js';

export const soundfontsRouter = Router();
const who = (req) => userFromToken(/^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1]);

// Who may make the server download a bank: SOUNDFONT_INSTALL=users (default: any signed-in user, big banks included),
// admin (admins only) or off.
const mode = () => { const m = String(process.env.SOUNDFONT_INSTALL || 'users').trim().toLowerCase(); return m === 'user' || m === 'all' || m === 'on' || m === '' ? 'users' : m; }; // forgiving: user/all/on = users
const allowed = (user, bank) => !!user && mode() !== 'off' && (isAdmin(user) || (mode() === 'users' && !!bank));

// Public: what can be installed on this server and what already is.
soundfontsRouter.get('/soundfonts/catalog', (req, res) => {
  const user = who(req);
  res.json({
    signedIn: !!user, mode: mode(), job: jobStatus(),
    banks: catalog().map((b) => ({ id: b.id, name: b.name, kind: b.kind, big: !!b.big, canInstall: allowed(user, b), bytes: b.bytes || null, license: b.license, attribution: b.attribution, source: b.source, installed: isInstalled(b.id) })),
  });
});
// The server downloads a bank from the catalog's fixed upstream URL into its soundfonts volume (idempotent, one job at a time).
soundfontsRouter.post('/soundfonts/install/:id', rateLimit({ windowMs: 3600_000, max: 20 }), (req, res) => {
  const user = who(req); if (!user) return res.status(401).json({ error: 'Sign in to install sounds' });
  if (!allowed(user, catalog().find((b) => b.id === String(req.params.id)))) return res.status(403).json({ error: 'This sound can only be installed by the site admin' });
  try { res.json({ job: startInstall(String(req.params.id)) }); } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
});
