// Mutopia Project (https://www.mutopiaproject.org): free sheet music, every piece Public Domain or Creative Commons.
// robots.txt: "Allow crawling of all content". We rate-limit (1.2s) and send an identifying User-Agent.
import { parseMidi, midiToLesson } from '../../../functions/midi.js';

const BASE = 'https://www.mutopiaproject.org';
const UA = 'Node.Pianista-harvester/0.1 (+https://github.com/ohmcodes/Node.Pianista)';
const get = async (url, bin) => {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return bin ? new Uint8Array(await r.arrayBuffer()) : r.text();
};
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

export function parseListing(html) {
  const out = [];
  for (const tbl of html.split('<table class="table-bordered result-table">').slice(1)) {
    const tds = [...tbl.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    const mid = /href="([^"]+\.mid)"/.exec(tbl)?.[1];
    const id = /piece-info\.cgi\?id=(\d+)/.exec(tbl)?.[1];
    if (!mid || !id) continue;
    const instrument = text(tds[4] || '');
    const license = text(tds[9] || '') || 'See source';
    out.push({
      sourceId: id, url: mid, instrument,
      meta: {
        title: text(tds[0]), composer: text(tds[1]).replace(/^by\s+/i, '').replace(/\s*\(.*?\)\s*$/, ''),
        genre: (text(tds[6]) || 'classical').toLowerCase(), license,
        source: `${BASE}/cgibin/piece-info.cgi?id=${id}`,
      },
    });
  }
  return out;
}

export default {
  id: 'mutopia',
  delayMs: 1200,
  async list() {
    const items = []; const seen = new Set();
    for (let start = 0; start < 5000; start += 10) {
      const html = await get(`${BASE}/cgibin/make-table.cgi?Instrument=Piano&startat=${start}&searchingfor=&Composer=&Style=&timelimit=1`);
      const page = parseListing(html);
      if (!page.length) break;
      for (const it of page) if (!seen.has(it.sourceId)) { seen.add(it.sourceId); items.push(it); }
      await new Promise((r) => setTimeout(r, 400));
    }
    // solo piano only, then round-robin by style so the first N imported are varied
    const solo = items.filter((i) => /^for piano( solo)?$/i.test(i.instrument) || /^for piano\b/i.test(i.instrument) && !/voice|violin|cello|flute|clarinet|horn|oboe|duet|four hands|two pianos/i.test(i.instrument));
    const byStyle = new Map();
    for (const it of solo) (byStyle.get(it.meta.genre) || byStyle.set(it.meta.genre, []).get(it.meta.genre)).push(it);
    const ordered = []; const lists = [...byStyle.values()];
    for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) ordered.push(l[i]);
    return ordered;
  },
  async fetch(item) {
    const bytes = await get(item.url, true);
    const meta = {
      id: `mutopia-${item.sourceId}`, title: item.meta.title, composer: item.meta.composer || 'Unknown',
      genre: item.meta.genre, license: item.meta.license, source: item.meta.source,
      attribution: `Mutopia Project (${item.meta.source})`, creator: 'Mutopia Project',
    };
    return midiToLesson(parseMidi(bytes), meta);
  },
};
