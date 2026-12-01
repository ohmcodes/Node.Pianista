import { config } from '../functions/config.js';
import { harvestStatus } from '../functions/harvestStatus.js';

export function registerRoutes(app) {
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/config', (_req, res) => res.json(config()));
  app.get('/api/harvest/status', (_req, res) => res.json(harvestStatus()));
}
