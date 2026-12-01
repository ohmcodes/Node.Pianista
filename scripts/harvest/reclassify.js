// Re-apply difficulty thresholds to already harvested sheets (no network).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { levelOf } from '../../public/js/shared/midi.js';
import { rebuildIndex } from '../../functions/notation.js';

const sheets = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'sheets');
const dir = path.join(sheets, 'harvested');
const counts = {};
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  const p = path.join(dir, f); const s = JSON.parse(fs.readFileSync(p, 'utf8'));
  s.level = levelOf(s); counts[s.level] = (counts[s.level] || 0) + 1;
  fs.writeFileSync(p, JSON.stringify(s));
}
console.log(counts, 'index:', rebuildIndex(sheets));
