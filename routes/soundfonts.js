import { Router } from 'express';
import { userFromToken } from '../functions/auth.js';
import { isAdmin } from '../functions/moderation.js';
import { catalog, isInstalled, jobStatus, startInstall } from '../functions/soundfonts.js';
import { rateLimit } from '../libs/rateLimit.js';

export const soundfontsRouter = Router();
const who = (req) => userFromToken(/^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1]);

// Public: what can be installed on this server and what already is.
soundfontsRouter.get('/soundfonts/catalog', (req, res) => {
  res.json({
    canInstall: isAdmin(who(req)), job: jobStatus(),
    banks: catalog().map((b) => ({ id: b.id, name: b.name, kind: b.kind, big: !!b.big, bytes: b.bytes || null, license: b.license, attribution: b.attribution, source: b.source, installed: isInstalled(b.id) })),
  });
});
// Admin only (ADMIN_USER_IDS): the server downloads a bank from the catalog's fixed upstream URL into its soundfonts volume.
soundfontsRouter.post('/soundfonts/install/:id', rateLimit({ windowMs: 3600_000, max: 20 }), (req, res) => {
  if (!isAdmin(who(req))) return res.status(403).json({ error: 'Only the site admin can install sounds on the server' });
  try { res.json({ job: startInstall(String(req.params.id)) }); } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
});
