// Download the free SoundFont banks into public/soundfonts/ and write manifest.json (same installer the live site uses).
//   node scripts/fetch-soundfonts.js            -> default banks
//   node scripts/fetch-soundfonts.js --all      -> also the big Salamander grand (~310 MB)
//   node scripts/fetch-soundfonts.js --only ydp-grand
// Re-runnable: banks already present are skipped. On the live site, an admin can instead use Sound > Get more sounds.
import { catalog, installBank } from '../functions/soundfonts.js';

const all = process.argv.includes('--all');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
for (const b of catalog()) {
  if (only && b.id !== only) continue;
  if (b.big && !all && !only) { console.log(`skip ${b.id} (big, use --all)`); continue; }
  try { console.log(await installBank(b.id, (t, p) => process.stdout.write(`  ${b.id}: ${t} ${Math.round(p * 100)}%\r`))); } catch (e) { console.warn(`  FAILED ${b.id}: ${e.message}`); }
}
