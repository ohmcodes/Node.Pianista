// Fails if the library has <100 sheets or any sheet lacks license/source.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const f = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'sheets', 'index.json');
const { items } = JSON.parse(fs.readFileSync(f, 'utf8'));
const bad = items.filter((s) => !s.license || !s.source);
console.log(`${items.length} sheets, ${bad.length} missing license/source`);
if (items.length < 100 || bad.length) { console.error('FAIL: need >=100 licensed sheets'); process.exit(1); }
