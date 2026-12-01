// Compile scripts/sheets-src.js -> public/sheets/starter/*.json and rebuild index.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import src from './sheets-src.js';
import { compileSheet, rebuildIndex } from '../functions/notation.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'public', 'sheets');
const out = path.join(dir, 'starter');
fs.mkdirSync(out, { recursive: true });
for (const s of src) fs.writeFileSync(path.join(out, `${s.id}.json`), JSON.stringify(compileSheet(s)));
console.log(`compiled ${src.length} starter sheets; index has ${rebuildIndex(dir)} total`);
