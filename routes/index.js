import { config } from '../functions/config.js';
import { harvestStatus } from '../functions/harvestStatus.js';
import { authRouter } from './auth.js';
import { socialRouter } from './social.js';

export function registerRoutes(app) {
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/config', (_req, res) => res.json(config()));
  app.get('/api/harvest/status', (_req, res) => res.json(harvestStatus()));
  app.use('/api/auth', authRouter);
  app.use('/api', socialRouter);
}
